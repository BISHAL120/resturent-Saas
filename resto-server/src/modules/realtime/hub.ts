/**
 * In-process connection/room registry.
 *
 * Rooms are derived from ticket claims only:
 *   staff -> tenant:<organizationId>
 *   guest -> order:<orderId>
 *
 * `publish` fans an envelope out to the tenant room and, for order entities,
 * to that order's room. A guest can never be in a tenant room and a staff
 * connection can never be in an order room, so scopes stay separated.
 */
import { WebSocket } from "ws"

import type {
  RealtimeEnvelope,
  RealtimeTicketClaims,
} from "./types"
import { orderRoom, tenantRoom } from "./types"

const SLOW_CONSUMER_BYTES = 1024 * 1024

export type RealtimeConnection = {
  id: string
  ws: WebSocket
  claims: RealtimeTicketClaims
  ip: string
  rooms: Set<string>
  isAlive: boolean
}

export class RealtimeHub {
  private readonly connections = new Set<RealtimeConnection>()
  private readonly rooms = new Map<string, Set<RealtimeConnection>>()
  private readonly tenantCounts = new Map<string, number>()
  private readonly ipCounts = new Map<string, number>()

  get size(): number {
    return this.connections.size
  }

  connectionsSnapshot(): RealtimeConnection[] {
    return [...this.connections]
  }

  tenantConnectionCount(organizationId: string): number {
    return this.tenantCounts.get(organizationId) ?? 0
  }

  ipConnectionCount(ip: string): number {
    return this.ipCounts.get(ip) ?? 0
  }

  /** Returns the exceeded limit name, or null when the connection fits. */
  checkCapacity(
    organizationId: string,
    ip: string,
    maxPerTenant: number,
    maxPerIp: number,
  ): "tenant" | "ip" | null {
    if (this.tenantConnectionCount(organizationId) >= maxPerTenant) {
      return "tenant"
    }
    if (this.ipConnectionCount(ip) >= maxPerIp) return "ip"
    return null
  }

  add(connection: RealtimeConnection): void {
    if (this.connections.has(connection)) return
    this.connections.add(connection)
    for (const room of connection.rooms) {
      let members = this.rooms.get(room)
      if (!members) {
        members = new Set()
        this.rooms.set(room, members)
      }
      members.add(connection)
    }
    this.bump(this.tenantCounts, connection.claims.organizationId, 1)
    this.bump(this.ipCounts, connection.ip, 1)
  }

  remove(connection: RealtimeConnection): void {
    if (!this.connections.delete(connection)) return
    for (const room of connection.rooms) {
      const members = this.rooms.get(room)
      if (!members) continue
      members.delete(connection)
      if (members.size === 0) this.rooms.delete(room)
    }
    this.bump(this.tenantCounts, connection.claims.organizationId, -1)
    this.bump(this.ipCounts, connection.ip, -1)
  }

  /** Send a JSON value directly to one connection. */
  sendJson(connection: RealtimeConnection, value: unknown): boolean {
    const { ws } = connection
    if (ws.readyState !== WebSocket.OPEN) return false
    if (ws.bufferedAmount > SLOW_CONSUMER_BYTES) {
      this.remove(connection)
      try {
        ws.close(1011, "slow consumer")
      } catch {
        // ignore close races
      }
      return false
    }
    try {
      ws.send(JSON.stringify(value))
      return true
    } catch {
      return false
    }
  }

  /**
   * Fan out an envelope. Order entities reach both the tenant room and the
   * order's guest room; everything else reaches the tenant room only.
   */
  publish(envelope: RealtimeEnvelope): number {
    const recipients = new Set<RealtimeConnection>()
    for (const connection of this.rooms.get(
      tenantRoom(envelope.organizationId),
    ) ?? []) {
      recipients.add(connection)
    }
    if (envelope.entity.kind === "order") {
      for (const connection of this.rooms.get(orderRoom(envelope.entity.id)) ??
        []) {
        recipients.add(connection)
      }
    }

    let delivered = 0
    for (const connection of recipients) {
      if (this.sendJson(connection, envelope)) delivered += 1
    }
    return delivered
  }

  private bump(map: Map<string, number>, key: string, delta: number): void {
    const next = (map.get(key) ?? 0) + delta
    if (next <= 0) map.delete(key)
    else map.set(key, next)
  }
}
