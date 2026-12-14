/**
 * WebSocket upgrade handling and connection lifecycle.
 *
 * Only `/api/v1/realtime/ws?ticket=...` upgrades are accepted. Tickets are
 * single-use, scoped by server-derived claims, and browser origins must match
 * the same allowlist used by the HTTP API. Unknown paths are destroyed and
 * unauthenticated connections are never established.
 */
import { randomUUID } from "node:crypto"
import type { IncomingMessage, Server } from "node:http"
import type { Duplex } from "node:stream"

import { WebSocketServer, type RawData, WebSocket } from "ws"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import { isAllowedBrowserOrigin } from "@/lib/tenant/domain"

import { setRealtimeHub } from "./events"
import { RealtimeHub, type RealtimeConnection } from "./hub"
import { consumeRealtimeTicket } from "./ticket"
import type { RealtimeTicketClaims } from "./types"
import { isRecord, roomsForClaims } from "./types"

export const REALTIME_WS_PATH = "/api/v1/realtime/ws"

const MAX_PAYLOAD_BYTES = 16 * 1024

type AttachedRealtime = {
  server: Server
  hub: RealtimeHub
  wss: WebSocketServer
  heartbeat: NodeJS.Timeout
  onUpgrade: (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => void
}

let attached: AttachedRealtime | null = null

function rejectUpgrade(
  socket: Duplex,
  status: number,
  code: string,
  message: string,
): void {
  if (socket.destroyed) return
  const body = JSON.stringify({
    success: false,
    error: { code, message },
  })
  const reason =
    status === 401
      ? "Unauthorized"
      : status === 403
        ? "Forbidden"
        : status === 429
          ? "Too Many Requests"
          : "Error"
  socket.write(
    "HTTP/1.1 " +
      status +
      " " +
      reason +
      "\r\n" +
      "Connection: close\r\n" +
      "Content-Type: application/json\r\n" +
      "Content-Length: " +
      Buffer.byteLength(body) +
      "\r\n\r\n" +
      body,
  )
  socket.destroy()
}

function originHeader(request: IncomingMessage): string | undefined {
  const origin = request.headers.origin
  if (Array.isArray(origin)) return origin[0]
  return origin
}

function allowedOrigin(request: IncomingMessage): boolean {
  const e = env()
  return isAllowedBrowserOrigin(originHeader(request), [
    ...e.corsOrigins,
    ...e.trustedOrigins,
  ])
}

function clientIp(request: IncomingMessage): string {
  return request.socket.remoteAddress ?? "unknown"
}

function handleMessage(connection: RealtimeConnection, data: RawData): void {
  let message: unknown
  try {
    message = JSON.parse(data.toString())
  } catch {
    return
  }
  if (!isRecord(message)) return

  // The client may only ping. Any subscribe/join message is ignored: scope is
  // fixed by the ticket claims and cannot be widened from the wire.
  if (message.type === "ping") {
    connection.ws.send(
      JSON.stringify({ type: "pong", timestamp: new Date().toISOString() }),
    )
  }
}

function registerConnection(
  hub: RealtimeHub,
  ws: WebSocket,
  claims: RealtimeTicketClaims,
  ip: string,
): void {
  const connection: RealtimeConnection = {
    id: randomUUID(),
    ws,
    claims,
    ip,
    rooms: new Set(roomsForClaims(claims)),
    isAlive: true,
  }

  hub.add(connection)
  logger.debug(
    { connectionId: connection.id, scope: claims.kind },
    "realtime connection opened",
  )

  ws.on("pong", () => {
    connection.isAlive = true
  })
  ws.on("message", (data) => handleMessage(connection, data))
  ws.on("close", () => {
    hub.remove(connection)
  })
  ws.on("error", () => {
    hub.remove(connection)
  })

  hub.sendJson(connection, {
    type: "realtime.connected",
    scope: claims.kind,
    timestamp: new Date().toISOString(),
  })
}

function startHeartbeat(hub: RealtimeHub): NodeJS.Timeout {
  const interval = setInterval(() => {
    for (const connection of hub.connectionsSnapshot()) {
      if (!connection.isAlive) {
        hub.remove(connection)
        try {
          connection.ws.terminate()
        } catch {
          // ignore termination races
        }
        continue
      }
      connection.isAlive = false
      try {
        connection.ws.ping()
      } catch {
        hub.remove(connection)
      }
    }
  }, env().REALTIME_HEARTBEAT_MS)
  interval.unref()
  return interval
}

/**
 * Attach the WebSocket server to an HTTP server. Returns the hub, or null when
 * realtime is disabled. Safe to call once per process; repeated calls return
 * the active hub.
 */
export function attachRealtime(server: Server): RealtimeHub | null {
  const e = env()
  if (!e.REALTIME_ENABLED) return null
  if (attached) return attached.hub

  const hub = new RealtimeHub()
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  })

  const onUpgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    let url: URL
    try {
      url = new URL(request.url ?? "", "http://realtime.local")
    } catch {
      socket.destroy()
      return
    }

    if (url.pathname !== REALTIME_WS_PATH) {
      socket.destroy()
      return
    }

    if (!allowedOrigin(request)) {
      rejectUpgrade(socket, 403, "FORBIDDEN", "Origin not allowed.")
      return
    }

    const ticket = url.searchParams.get("ticket")
    const claims = ticket ? consumeRealtimeTicket(ticket) : null
    if (!claims) {
      rejectUpgrade(
        socket,
        401,
        "UNAUTHENTICATED",
        "A valid realtime ticket is required.",
      )
      return
    }

    const ip = clientIp(request)
    const exceeded = hub.checkCapacity(
      claims.organizationId,
      ip,
      e.REALTIME_MAX_CONNECTIONS_PER_TENANT,
      e.REALTIME_MAX_CONNECTIONS_PER_IP,
    )
    if (exceeded) {
      rejectUpgrade(
        socket,
        429,
        "RATE_LIMITED",
        "Too many realtime connections.",
      )
      return
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      registerConnection(hub, ws, claims, ip)
    })
  }

  server.on("upgrade", onUpgrade)
  const heartbeat = startHeartbeat(hub)

  attached = { server, hub, wss, heartbeat, onUpgrade }
  setRealtimeHub(hub)
  logger.info({ path: REALTIME_WS_PATH }, "realtime server attached")
  return hub
}

/** Close every socket and detach from the HTTP server (tests/shutdown). */
export async function closeRealtime(): Promise<void> {
  const current = attached
  if (!current) return
  attached = null
  setRealtimeHub(null)

  clearInterval(current.heartbeat)
  current.server.off("upgrade", current.onUpgrade)

  for (const ws of current.wss.clients) {
    try {
      ws.close(1001, "server shutting down")
    } catch {
      // ignore
    }
    try {
      ws.terminate()
    } catch {
      // ignore
    }
  }

  await new Promise<void>((resolve) => {
    current.wss.close(() => resolve())
  })
  logger.info("realtime server closed")
}
