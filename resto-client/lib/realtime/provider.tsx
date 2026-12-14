"use client"

/**
 * Realtime connection providers.
 *
 * Staff panels mount `StaffRealtimeProvider` once per layout; the guest order
 * tracking screen mounts `GuestRealtime`. Each instance owns exactly one
 * socket, fetches a fresh single-use ticket for every attempt and invalidates
 * TanStack Query prefixes instead of merging payloads into the cache.
 */
import * as React from "react"

import { useQueryClient } from "@tanstack/react-query"
import { usePathname } from "next/navigation"

import { ApiClientError, apiFetch } from "@/lib/api/client"

import {
  backoffDelay,
  deriveWsUrl,
  parseEnvelope,
  queryPrefixesForEvent,
  resyncPrefixes,
  type RealtimeEnvelope,
  type RealtimeScope,
  type RealtimeTicket,
} from "./client"
import {
  realtimeStatusStore,
  type ConnectionStatus,
  type RealtimeStatusStore,
} from "./store"

const AUTH_RETRY_MS = 60_000

const STAFF_TICKET_ENDPOINT = "/api/v1/realtime/ticket"
const GUEST_TICKET_ENDPOINT = "/api/v1/realtime/guest-ticket"

function fetchStaffTicket(): Promise<RealtimeTicket> {
  return apiFetch<RealtimeTicket>(STAFF_TICKET_ENDPOINT, { method: "POST" })
}

function fetchGuestTicket(
  reference: string,
  token: string,
): Promise<RealtimeTicket> {
  return apiFetch<RealtimeTicket>(GUEST_TICKET_ENDPOINT, {
    method: "POST",
    json: { reference, guestToken: token },
  })
}

/**
 * A denied ticket is not a transient network failure: retrying quickly would
 * just burn the rate limit. Staff get 401/403 when the session is gone or the
 * role is wrong; guest ticket issuance returns 404 for a bad order token.
 */
function isTicketDenied(error: unknown, scope: RealtimeScope): boolean {
  if (!(error instanceof ApiClientError)) return false
  if (error.status === 401 || error.status === 403) return true
  return scope === "guest" && error.status === 404
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

type RealtimeConnectionOptions = {
  scope: RealtimeScope
  getTicket: () => Promise<RealtimeTicket>
  onEnvelope: (envelope: RealtimeEnvelope) => void
  onReconnect: () => void
}

class RealtimeConnection {
  private readonly scope: RealtimeScope
  private readonly getTicket: () => Promise<RealtimeTicket>
  private readonly onEnvelope: (envelope: RealtimeEnvelope) => void
  private readonly onReconnect: () => void
  private readonly store: RealtimeStatusStore
  private readonly id = Symbol("realtime-connection")
  private readonly closedSockets = new WeakSet<WebSocket>()

  private socket: WebSocket | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private connecting = false
  private started = false
  private disposed = false
  private pausedForAuth = false
  private hasConnected = false

  constructor(options: RealtimeConnectionOptions) {
    this.scope = options.scope
    this.getTicket = options.getTicket
    this.onEnvelope = options.onEnvelope
    this.onReconnect = options.onReconnect
    this.store = realtimeStatusStore(options.scope)
  }

  start(): void {
    if (this.started || this.disposed) return
    this.started = true
    this.store.register(this.id)
    void this.connect()
  }

  stop(): void {
    if (this.disposed) return
    this.disposed = true
    this.started = false
    this.connecting = false
    this.clearTimer()

    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.onopen = null
      socket.onmessage = null
      socket.onerror = null
      socket.onclose = null
      try {
        socket.close()
      } catch {
        // already closed
      }
    }

    this.setStatus("disconnected")
    this.store.unregister(this.id)
  }

  /** Retry immediately after a denied ticket when the operator navigates. */
  retryNow(): void {
    if (this.disposed || !this.pausedForAuth) return
    this.pausedForAuth = false
    this.clearTimer()
    void this.connect()
  }

  private setStatus(status: ConnectionStatus): void {
    this.store.update(this.id, status)
  }

  private socketUrl(ticket: RealtimeTicket): string {
    const hostname =
      typeof window === "undefined" ? "localhost" : window.location.hostname
    const base = deriveWsUrl({
      hostname,
      wsPath: ticket.wsPath,
      envBase: process.env.NEXT_PUBLIC_REALTIME_WS_URL,
    })
    const separator = base.includes("?") ? "&" : "?"
    return base + separator + "ticket=" + encodeURIComponent(ticket.ticket)
  }

  private clearTimer(): void {
    if (this.timer === null) return
    clearTimeout(this.timer)
    this.timer = null
  }

  private scheduleReconnect(): void {
    if (this.disposed) return
    this.clearTimer()
    this.setStatus("disconnected")
    const delay = backoffDelay(this.attempt)
    this.attempt += 1
    this.timer = setTimeout(() => {
      this.timer = null
      void this.connect()
    }, delay)
  }

  private scheduleAuthRetry(): void {
    if (this.disposed) return
    this.clearTimer()
    this.setStatus("disconnected")
    this.timer = setTimeout(() => {
      this.timer = null
      this.pausedForAuth = false
      void this.connect()
    }, AUTH_RETRY_MS)
  }

  private handleClose(socket: WebSocket): void {
    if (this.closedSockets.has(socket)) return
    this.closedSockets.add(socket)
    if (this.socket === socket) this.socket = null
    this.connecting = false
    if (this.disposed) return
    this.setStatus("disconnected")
    this.scheduleReconnect()
  }

  private handleMessage(data: unknown): void {
    if (this.disposed || typeof data !== "string") return

    let parsed: unknown
    try {
      parsed = JSON.parse(data)
    } catch {
      return
    }
    if (!isRecord(parsed)) return

    if (parsed.type === "realtime.connected") {
      this.setStatus("connected")
      return
    }
    if (parsed.type === "pong") return

    const envelope = parseEnvelope(parsed)
    if (envelope) this.onEnvelope(envelope)
  }

  private async connect(): Promise<void> {
    if (this.disposed || this.connecting || this.socket) return

    this.connecting = true
    this.setStatus("connecting")

    let ticket: RealtimeTicket
    try {
      ticket = await this.getTicket()
    } catch (error) {
      this.connecting = false
      if (this.disposed) return
      if (isTicketDenied(error, this.scope)) {
        this.pausedForAuth = true
        this.scheduleAuthRetry()
      } else {
        this.scheduleReconnect()
      }
      return
    }

    if (this.disposed) {
      this.connecting = false
      return
    }

    let socket: WebSocket
    try {
      socket = new WebSocket(this.socketUrl(ticket))
    } catch {
      this.connecting = false
      this.scheduleReconnect()
      return
    }

    this.socket = socket

    socket.onopen = () => {
      if (this.disposed) {
        try {
          socket.close()
        } catch {
          // already closed
        }
        return
      }
      this.connecting = false
      this.attempt = 0
      this.setStatus("connected")
      if (this.hasConnected) this.onReconnect()
      this.hasConnected = true
    }

    socket.onmessage = (message) => this.handleMessage(message.data)

    socket.onerror = () => {
      this.handleClose(socket)
      try {
        socket.close()
      } catch {
        // already closed
      }
    }

    socket.onclose = () => this.handleClose(socket)
  }
}

/**
 * Shared engine: one effect owns one connection for the lifetime of the
 * returned hook. Cleanup closes the socket and cancels timers so a late
 * ticket response can never open a socket after unmount.
 */
function useRealtimeConnection(input: {
  scope: RealtimeScope
  enabled: boolean
  connectionKey: string
  getTicket: () => Promise<RealtimeTicket>
}): void {
  const queryClient = useQueryClient()
  const pathname = usePathname()
  const { scope, enabled, connectionKey } = input

  const getTicketRef = React.useRef(input.getTicket)
  React.useEffect(() => {
    getTicketRef.current = input.getTicket
  }, [input.getTicket])

  const controllerRef = React.useRef<RealtimeConnection | null>(null)

  React.useEffect(() => {
    if (!enabled) return

    const controller = new RealtimeConnection({
      scope,
      getTicket: () => getTicketRef.current(),
      onEnvelope: (envelope) => {
        for (const prefix of queryPrefixesForEvent(envelope.type, scope)) {
          void queryClient.invalidateQueries({ queryKey: prefix })
        }
      },
      onReconnect: () => {
        for (const prefix of resyncPrefixes(scope)) {
          void queryClient.invalidateQueries({ queryKey: prefix })
        }
      },
    })

    controllerRef.current = controller
    controller.start()

    return () => {
      controller.stop()
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }, [enabled, scope, connectionKey, queryClient])

  // A denied staff ticket recovers when the operator navigates (e.g. signs in
  // again in a new tab and returns to a panel path).
  React.useEffect(() => {
    controllerRef.current?.retryNow()
  }, [pathname])
}

export function StaffRealtimeProvider({
  children,
}: {
  children: React.ReactNode
}) {
  useRealtimeConnection({
    scope: "staff",
    enabled: true,
    connectionKey: "staff",
    getTicket: fetchStaffTicket,
  })
  return <>{children}</>
}

/** Opens the order-scoped guest socket; renders nothing. */
export function useGuestRealtime(reference: string, token: string | null): void {
  useRealtimeConnection({
    scope: "guest",
    enabled: Boolean(reference && token),
    connectionKey: reference + "|" + (token ?? ""),
    getTicket: () => fetchGuestTicket(reference, token ?? ""),
  })
}

export function GuestRealtime({
  reference,
  token,
}: {
  reference: string
  token: string | null
}) {
  useGuestRealtime(reference, token)
  return null
}
