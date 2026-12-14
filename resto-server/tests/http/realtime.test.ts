import { randomUUID } from "node:crypto"
import http from "node:http"
import type { AddressInfo } from "node:net"

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest"
import request from "supertest"
import { WebSocket } from "ws"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import {
  attachRealtime,
  closeRealtime,
  getRealtimeHub,
  issueRealtimeTicket,
  publishRealtimeEvent,
  resetRealtimeTicketStateForTests,
  verifyRealtimeTicket,
  type RealtimeTicketInput,
} from "@/modules/realtime"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

type JsonMessage = Record<string, unknown> & {
  type?: string
  entity?: { kind?: string; id?: string }
  payload?: Record<string, unknown>
}

type TestClient = {
  ws: WebSocket
  messages: JsonMessage[]
  waiters: Array<() => void>
}

const app = createApp()
const openClients: WebSocket[] = []

let server: http.Server
let port: number

function staffInput(organizationId: string): RealtimeTicketInput {
  return {
    kind: "staff",
    organizationId,
    userId: "user_" + organizationId,
    memberId: "member_" + organizationId,
    roles: ["Admin"],
  }
}

function guestInput(organizationId: string, orderId: string): RealtimeTicketInput {
  return {
    kind: "guest",
    organizationId,
    orderId,
    reference: "ORD-" + orderId,
  }
}

function wsUrl(ticket: string | null): string {
  const base = "ws://127.0.0.1:" + port + "/api/v1/realtime/ws"
  return ticket ? base + "?ticket=" + encodeURIComponent(ticket) : base
}

function waitFor(
  client: TestClient,
  predicate: (message: JsonMessage) => boolean,
  from = 0,
  timeoutMs = 3_000,
): Promise<JsonMessage> {
  const find = (): JsonMessage | undefined => {
    for (let index = from; index < client.messages.length; index += 1) {
      const message = client.messages[index]
      if (message && predicate(message)) return message
    }
    return undefined
  }

  const existing = find()
  if (existing) return Promise.resolve(existing)

  return new Promise((resolve, reject) => {
    const remove = () => {
      const index = client.waiters.indexOf(check)
      if (index >= 0) client.waiters.splice(index, 1)
    }
    const timer = setTimeout(() => {
      remove()
      reject(new Error("timed out waiting for a realtime message"))
    }, timeoutMs)
    const check = () => {
      const found = find()
      if (!found) return
      clearTimeout(timer)
      remove()
      resolve(found)
    }
    client.waiters.push(check)
  })
}

function waitUntil(predicate: () => boolean, timeoutMs = 2_000): Promise<void> {
  const started = Date.now()
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (predicate()) {
        resolve()
        return
      }
      if (Date.now() - started > timeoutMs) {
        reject(new Error("timed out waiting for a condition"))
        return
      }
      setTimeout(tick, 5)
    }
    tick()
  })
}

async function openClient(ticket: string, origin: string): Promise<TestClient> {
  const client: TestClient = { ws: null as unknown as WebSocket, messages: [], waiters: [] }
  const ws = new WebSocket(wsUrl(ticket), { headers: { Origin: origin } })
  client.ws = ws
  openClients.push(ws)

  ws.on("message", (data) => {
    try {
      client.messages.push(JSON.parse(data.toString()) as JsonMessage)
    } catch {
      return
    }
    for (const waiter of [...client.waiters]) waiter()
  })

  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve())
    ws.once("error", reject)
    ws.once("unexpected-response", (_req, response) => {
      reject(new Error("unexpected upgrade response " + response.statusCode))
    })
  })

  await waitFor(client, (message) => message.type === "realtime.connected")
  return client
}

function upgradeStatus(ticket: string | null, origin?: string): Promise<number> {
  return new Promise((resolve) => {
    const headers: Record<string, string> = origin ? { Origin: origin } : {}
    const ws = new WebSocket(wsUrl(ticket), { headers })
    let settled = false
    const finish = (status: number) => {
      if (settled) return
      settled = true
      resolve(status)
      try {
        ws.terminate()
      } catch {
        // ignore
      }
    }
    ws.on("open", () => finish(101))
    ws.on("unexpected-response", (_req, response) => {
      response.resume()
      finish(response.statusCode ?? 0)
    })
    ws.on("error", () => finish(0))
    setTimeout(() => finish(-1), 3_000).unref()
  })
}

beforeAll(async () => {
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  port = (server.address() as AddressInfo).port
  attachRealtime(server)
})

afterAll(async () => {
  for (const ws of openClients) {
    try {
      ws.terminate()
    } catch {
      // ignore
    }
  }
  await closeRealtime()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
  resetRealtimeTicketStateForTests()
})

afterEach(async () => {
  for (const ws of openClients) {
    try {
      ws.terminate()
    } catch {
      // ignore
    }
  }
  openClients.length = 0
  const hub = getRealtimeHub()
  if (hub) await waitUntil(() => hub.size === 0)
})

async function setupOrder() {
  const tenant = await createSignedInTenant({
    slug: "rt-" + randomUUID().slice(0, 8),
  })
  await createBranch(tenant.organizationId)
  const category = await prisma.menuCategory.create({
    data: {
      organizationId: tenant.organizationId,
      name: "Mains",
      slug: "mains",
      updatedAt: new Date(),
    },
    select: { id: true },
  })
  const item = await prisma.menuItem.create({
    data: {
      organizationId: tenant.organizationId,
      categoryId: category.id,
      name: "Dish",
      priceMinor: 1000,
      station: "Kitchen",
      updatedAt: new Date(),
    },
    select: { id: true },
  })

  const placed = await request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Idempotency-Key", "rt-order-" + randomUUID())
    .send({
      channel: "takeaway",
      guestName: "Realtime Guest",
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
  expect(placed.status).toBe(201)

  return {
    tenant,
    orderId: placed.body.data.order.id as string,
    reference: placed.body.data.order.publicReference as string,
    token: placed.body.data.trackingToken as string,
  }
}

describe("realtime ticket endpoints", () => {
  test("issues staff and guest tickets with server-derived claims", async () => {
    const fixture = await setupOrder()
    const origin = tenantOrigin(fixture.tenant.slug)

    const staff = await request(app)
      .post("/api/v1/realtime/ticket")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", origin)
      .set("Cookie", fixture.tenant.cookie)
    expect(staff.status).toBe(200)
    expect(staff.body.data.wsPath).toBe("/api/v1/realtime/ws")
    expect(staff.body.data.expiresAt).toBeTruthy()
    expect(verifyRealtimeTicket(staff.body.data.ticket)).toMatchObject({
      kind: "staff",
      organizationId: fixture.tenant.organizationId,
      userId: fixture.tenant.userId,
    })

    const guest = await request(app)
      .post("/api/v1/realtime/guest-ticket")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", origin)
      .send({ reference: fixture.reference, guestToken: fixture.token })
    expect(guest.status).toBe(200)
    expect(verifyRealtimeTicket(guest.body.data.ticket)).toMatchObject({
      kind: "guest",
      organizationId: fixture.tenant.organizationId,
      orderId: fixture.orderId,
      reference: fixture.reference,
    })
  })

  test("guest tickets reject a wrong token or reference without leaking existence", async () => {
    const fixture = await setupOrder()
    const origin = tenantOrigin(fixture.tenant.slug)

    const wrongToken = await request(app)
      .post("/api/v1/realtime/guest-ticket")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", origin)
      .send({ reference: fixture.reference, guestToken: "not-the-token" })
    expect(wrongToken.status).toBe(404)
    expect(wrongToken.body.error).toMatchObject({
      code: "NOT_FOUND",
      message: "Order not found.",
    })

    const wrongReference = await request(app)
      .post("/api/v1/realtime/guest-ticket")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", origin)
      .send({ reference: "ORD-NOPE00", guestToken: fixture.token })
    expect(wrongReference.status).toBe(404)
    expect(wrongReference.body.error.code).toBe("NOT_FOUND")
  })

  test("staff tickets require an authenticated member", async () => {
    const fixture = await setupOrder()
    const anonymous = await request(app)
      .post("/api/v1/realtime/ticket")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
    expect(anonymous.status).toBe(401)
    expect(anonymous.body.error.code).toBe("UNAUTHENTICATED")
  })
})

describe("realtime upgrade auth", () => {
  test("rejects a missing ticket and a disallowed origin", async () => {
    const origin = tenantOrigin("rt-upgrade")
    expect(await upgradeStatus(null, origin)).toBe(401)

    const { ticket } = issueRealtimeTicket(staffInput("org_upgrade"))
    expect(await upgradeStatus(ticket, "http://evil.test")).toBe(403)
  })

  test("rejects a reused ticket", async () => {
    const origin = tenantOrigin("rt-reuse")
    const { ticket } = issueRealtimeTicket(staffInput("org_reuse"))

    const client = await openClient(ticket, origin)
    expect(await upgradeStatus(ticket, origin)).toBe(401)
    client.ws.terminate()
  })
})

describe("realtime delivery and isolation", () => {
  test("staff see their tenant, guests see only their order", async () => {
    const origin = tenantOrigin("rt-delivery")
    const organizationId = "org_delivery"
    const otherOrganizationId = "org_other"

    const staffA = await openClient(
      issueRealtimeTicket(staffInput(organizationId)).ticket,
      origin,
    )
    const staffB = await openClient(
      issueRealtimeTicket(staffInput(otherOrganizationId)).ticket,
      origin,
    )
    const guest = await openClient(
      issueRealtimeTicket(guestInput(organizationId, "order_a")).ticket,
      origin,
    )

    const staffAFrom = staffA.messages.length
    const guestFrom = guest.messages.length
    publishRealtimeEvent({
      type: "order.status_changed",
      organizationId,
      entity: { kind: "order", id: "order_a" },
      payload: { orderId: "order_a", status: "accepted" },
    })

    const staffEvent = await waitFor(
      staffA,
      (message) => message.type === "order.status_changed",
      staffAFrom,
    )
    expect(staffEvent).toMatchObject({
      organizationId,
      entity: { kind: "order", id: "order_a" },
      payload: { orderId: "order_a", status: "accepted" },
    })
    expect(typeof staffEvent.id).toBe("string")
    expect(typeof staffEvent.timestamp).toBe("string")

    const guestEvent = await waitFor(
      guest,
      (message) => message.type === "order.status_changed",
      guestFrom,
    )
    expect(guestEvent).toMatchObject({
      entity: { kind: "order", id: "order_a" },
      payload: { status: "accepted" },
    })

    // Staff of another tenant receive nothing. Ping afterwards as an ordered
    // barrier; any leaked event would arrive before the pong.
    const staffBFrom = staffB.messages.length
    publishRealtimeEvent({
      type: "order.status_changed",
      organizationId,
      entity: { kind: "order", id: "order_a" },
      payload: { orderId: "order_a", status: "ready" },
    })
    staffB.ws.send(JSON.stringify({ type: "ping" }))
    await waitFor(staffB, (message) => message.type === "pong", staffBFrom)
    expect(
      staffB.messages
        .slice(staffBFrom)
        .some((message) => message.type === "order.status_changed"),
    ).toBe(false)

    // A guest must not receive another order's event.
    const otherOrderFrom = guest.messages.length
    publishRealtimeEvent({
      type: "order.status_changed",
      organizationId,
      entity: { kind: "order", id: "order_b" },
      payload: { orderId: "order_b", status: "ready" },
    })
    guest.ws.send(JSON.stringify({ type: "ping" }))
    await waitFor(guest, (message) => message.type === "pong", otherOrderFrom)
    expect(
      guest.messages
        .slice(otherOrderFrom)
        .some(
          (message) =>
            message.type === "order.status_changed" &&
            message.entity?.id === "order_b",
        ),
    ).toBe(false)

    // Tenant-wide events never reach a guest connection.
    const reservationFrom = guest.messages.length
    const staffReservationFrom = staffA.messages.length
    publishRealtimeEvent({
      type: "reservation.created",
      organizationId,
      entity: { kind: "reservation", id: "res_1" },
      payload: { reservationId: "res_1", status: "pending" },
    })
    await waitFor(
      staffA,
      (message) => message.type === "reservation.created",
      staffReservationFrom,
    )
    guest.ws.send(JSON.stringify({ type: "ping" }))
    await waitFor(guest, (message) => message.type === "pong", reservationFrom)
    expect(
      guest.messages
        .slice(reservationFrom)
        .some((message) => message.type === "reservation.created"),
    ).toBe(false)
  })

  test("removing a connection drops the hub count and stops delivery", async () => {
    const origin = tenantOrigin("rt-cleanup")
    const hub = getRealtimeHub()
    expect(hub).not.toBeNull()

    const client = await openClient(
      issueRealtimeTicket(staffInput("org_cleanup")).ticket,
      origin,
    )
    expect(hub!.size).toBe(1)
    expect(hub!.tenantConnectionCount("org_cleanup")).toBe(1)

    client.ws.terminate()
    await waitUntil(() => hub!.size === 0)
    expect(hub!.tenantConnectionCount("org_cleanup")).toBe(0)

    const delivered = hub!.publish({
      id: "evt_after_close",
      type: "order.status_changed",
      organizationId: "org_cleanup",
      entity: { kind: "order", id: "order_x" },
      payload: {},
      timestamp: new Date().toISOString(),
    })
    expect(delivered).toBe(0)
  })
})
