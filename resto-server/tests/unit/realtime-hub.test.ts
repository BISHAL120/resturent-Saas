import { describe, expect, test } from "vitest"

import { RealtimeHub, type RealtimeConnection } from "@/modules/realtime/hub"
import {
  orderRoom,
  roomsForClaims,
  tenantRoom,
  type RealtimeEnvelope,
  type RealtimeTicketClaims,
} from "@/modules/realtime/types"

class FakeSocket {
  readyState = 1
  bufferedAmount = 0
  readonly sent: string[] = []

  send(value: string): void {
    this.sent.push(value)
  }

  close(): void {
    this.readyState = 3
  }

  terminate(): void {
    this.readyState = 3
  }
}

function connection(
  id: string,
  claims: RealtimeTicketClaims,
  ip = "127.0.0.1",
): { connection: RealtimeConnection; socket: FakeSocket } {
  const socket = new FakeSocket()
  return {
    socket,
    connection: {
      id,
      ws: socket as unknown as RealtimeConnection["ws"],
      claims,
      ip,
      rooms: new Set(roomsForClaims(claims)),
      isAlive: true,
    },
  }
}

const staffA: RealtimeTicketClaims = {
  kind: "staff",
  organizationId: "org_a",
  userId: "user_a",
  memberId: "member_a",
  roles: ["Admin"],
  nonce: "nonce-a",
  exp: Math.floor(Date.now() / 1000) + 60,
}

const staffB: RealtimeTicketClaims = {
  ...staffA,
  organizationId: "org_b",
  userId: "user_b",
  memberId: "member_b",
  nonce: "nonce-b",
}

const guest1: RealtimeTicketClaims = {
  kind: "guest",
  organizationId: "org_a",
  orderId: "order_1",
  reference: "ORD-1",
  nonce: "nonce-g",
  exp: Math.floor(Date.now() / 1000) + 60,
}

function envelope(input: Partial<RealtimeEnvelope> & {
  type: RealtimeEnvelope["type"]
  organizationId: string
  entity: RealtimeEnvelope["entity"]
}): RealtimeEnvelope {
  return {
    id: "evt_1",
    payload: {},
    timestamp: new Date().toISOString(),
    ...input,
  }
}

describe("realtime hub", () => {
  test("isolates tenants and guest order rooms", () => {
    const hub = new RealtimeHub()
    const a = connection("a", staffA)
    const b = connection("b", staffB)
    const g = connection("g", guest1)
    hub.add(a.connection)
    hub.add(b.connection)
    hub.add(g.connection)

    expect(hub.tenantConnectionCount("org_a")).toBe(2)
    expect(hub.tenantConnectionCount("org_b")).toBe(1)

    const orderEvent = envelope({
      type: "order.status_changed",
      organizationId: "org_a",
      entity: { kind: "order", id: "order_1" },
    })
    expect(hub.publish(orderEvent)).toBe(2)
    expect(a.socket.sent).toHaveLength(1)
    expect(g.socket.sent).toHaveLength(1)
    expect(b.socket.sent).toHaveLength(0)

    const otherOrder = envelope({
      type: "order.status_changed",
      organizationId: "org_a",
      entity: { kind: "order", id: "order_2" },
    })
    // No guest is in order_2; only the tenant staff connection receives it.
    expect(hub.publish(otherOrder)).toBe(1)
    expect(g.socket.sent).toHaveLength(1)

    const reservationEvent = envelope({
      type: "reservation.created",
      organizationId: "org_a",
      entity: { kind: "reservation", id: "res_1" },
    })
    // Tenant room only: the guest must not see tenant-wide reservations.
    expect(hub.publish(reservationEvent)).toBe(1)
    expect(g.socket.sent).toHaveLength(1)
    expect(a.socket.sent).toHaveLength(3)

    hub.remove(g.connection)
    expect(hub.size).toBe(2)
    expect(hub.tenantConnectionCount("org_a")).toBe(1)

    expect(a.connection.rooms.has(tenantRoom("org_a"))).toBe(true)
    expect(g.connection.rooms.has(orderRoom("order_1"))).toBe(true)
  })

  test("caps connections per tenant and per IP", () => {
    const hub = new RealtimeHub()
    const first = connection("a", staffA, "10.0.0.1")
    hub.add(first.connection)

    expect(hub.checkCapacity("org_a", "10.0.0.2", 2, 5)).toBeNull()
    expect(hub.checkCapacity("org_a", "10.0.0.2", 1, 5)).toBe("tenant")
    expect(hub.checkCapacity("org_a", "10.0.0.1", 5, 1)).toBe("ip")
  })
})
