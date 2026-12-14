import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { prisma } from "@/lib/prisma"
import {
  createBranch,
  createSignedInTenant,
  signInCookie,
  type TestTenant,
} from "../helpers/factories"
import { resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
})

async function seedMenu(tenant: TestTenant, priceMinor = 1000): Promise<string> {
  const category = await request(app)
    .post("/api/v1/admin/menu/categories")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ name: "Mains" })
  expect(category.status).toBe(201)

  const item = await request(app)
    .post("/api/v1/admin/menu/items")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({
      categoryId: category.body.data.id,
      name: "Ribeye",
      priceMinor,
      station: "Grill",
    })
  expect(item.status).toBe(201)
  return item.body.data.id as string
}

async function placeGuestOrder(
  tenant: TestTenant,
  itemId: string,
  key: string,
) {
  return request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Idempotency-Key", key)
    .send({
      channel: "takeaway",
      items: [{ menuItemId: itemId, quantity: 1 }],
      guestName: "Security Guest",
    })
}

async function setupOrderFixture(slug: string) {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId, {
    taxRateBps: 825,
    serviceChargeBps: 0,
  })
  const itemId = await seedMenu(tenant)

  const table = await request(app)
    .post("/api/v1/admin/tables")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ label: "T1", seats: 4, branchId: branch.id })
  expect(table.status).toBe(201)

  const seated = await request(app)
    .post(`/api/v1/waiter/tables/${table.body.data.id}/seat`)
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ guestCount: 2 })
  expect(seated.status).toBe(201)

  const order = await request(app)
    .post("/api/v1/waiter/orders")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .set("Idempotency-Key", `${slug}-order-key`)
    .send({
      tableSessionId: seated.body.data.session.id,
      items: [{ menuItemId: itemId, quantity: 1 }],
    })
  expect(order.status).toBe(201)

  return {
    tenant,
    itemId,
    orderId: order.body.data.id as string,
    totalMinor: order.body.data.totalMinor as number,
  }
}

describe("tenancy isolation", () => {
  test("another tenant's order, menu item and customer IDs are not reachable", async () => {
    const a = await createSignedInTenant({ slug: "isolation-a" })
    const b = await createSignedInTenant({ slug: "isolation-b" })
    await createBranch(b.organizationId)
    const bItemId = await seedMenu(b)

    const placed = await placeGuestOrder(b, bItemId, "isolation-order-key")
    expect(placed.status).toBe(201)
    const bOrderId = placed.body.data.order.id as string

    const bCustomer = await prisma.customer.create({
      data: { organizationId: b.organizationId, name: "B Guest" },
      select: { id: true },
    })

    const orderRead = await request(app)
      .get(`/api/v1/admin/orders/${bOrderId}`)
      .set("Host", tenantHost(a.slug))
      .set("Cookie", a.cookie)
    expect(orderRead.status).toBe(404)
    expect(orderRead.body.error.code).toBe("NOT_FOUND")

    const orderList = await request(app)
      .get("/api/v1/admin/orders")
      .set("Host", tenantHost(a.slug))
      .set("Cookie", a.cookie)
    expect(orderList.status).toBe(200)
    expect(
      (orderList.body.data.items as Array<{ id: string }>).some(
        (item) => item.id === bOrderId,
      ),
    ).toBe(false)

    const itemUpdate = await request(app)
      .patch(`/api/v1/admin/menu/items/${bItemId}`)
      .set("Host", tenantHost(a.slug))
      .set("Origin", tenantOrigin(a.slug))
      .set("Cookie", a.cookie)
      .send({ name: "Hijacked" })
    expect(itemUpdate.status).toBe(404)
    expect(itemUpdate.body.error.code).toBe("NOT_FOUND")

    const stillThere = await prisma.menuItem.findUniqueOrThrow({
      where: { id: bItemId },
      select: { name: true },
    })
    expect(stillThere.name).toBe("Ribeye")

    const customerRead = await request(app)
      .get(`/api/v1/admin/customers/${bCustomer.id}`)
      .set("Host", tenantHost(a.slug))
      .set("Cookie", a.cookie)
    expect(customerRead.status).toBe(404)

    const customerUpdate = await request(app)
      .patch(`/api/v1/admin/customers/${bCustomer.id}`)
      .set("Host", tenantHost(a.slug))
      .set("Origin", tenantOrigin(a.slug))
      .set("Cookie", a.cookie)
      .send({ notes: "Hijacked" })
    expect(customerUpdate.status).toBe(404)

    const untouched = await prisma.customer.findUniqueOrThrow({
      where: { id: bCustomer.id },
      select: { notes: true },
    })
    expect(untouched.notes).toBeNull()
  })

  test("a guest tracking token only works on its own tenant and order", async () => {
    const b = await createSignedInTenant({ slug: "token-tenant-b" })
    await createBranch(b.organizationId)
    const bItemId = await seedMenu(b)
    const placed = await placeGuestOrder(b, bItemId, "token-order-key")
    expect(placed.status).toBe(201)

    const reference = placed.body.data.order.publicReference as string
    const token = placed.body.data.trackingToken as string

    const other = await createSignedInTenant({ slug: "token-tenant-a" })
    const crossTenant = await request(app)
      .get(`/api/v1/storefront/orders/${reference}`)
      .set("Host", tenantHost(other.slug))
      .set("x-order-token", token)
    expect(crossTenant.status).toBe(404)
    expect(crossTenant.body.error.code).toBe("NOT_FOUND")

    const wrongToken = await request(app)
      .get(`/api/v1/storefront/orders/${reference}`)
      .set("Host", tenantHost(b.slug))
      .set("x-order-token", "not-the-token")
    expect(wrongToken.status).toBe(404)
  })
})

describe("authentication tokens", () => {
  test("guest tracking tokens cannot authenticate staff endpoints", async () => {
    const tenant = await createSignedInTenant({ slug: "guest-vs-staff" })
    await createBranch(tenant.organizationId)
    const itemId = await seedMenu(tenant)
    const placed = await placeGuestOrder(tenant, itemId, "guest-staff-key")
    expect(placed.status).toBe(201)

    const token = placed.body.data.trackingToken as string
    const orderId = placed.body.data.order.id as string

    for (const path of [
      `/api/v1/admin/orders/${orderId}`,
      `/api/v1/waiter/orders/${orderId}`,
      "/api/v1/kitchen/tickets",
      "/api/v1/admin/settings",
    ]) {
      const res = await request(app)
        .get(path)
        .set("Host", tenantHost(tenant.slug))
        .set("x-order-token", token)
      expect(res.status).toBe(401)
      expect(res.body.error.code).toBe("UNAUTHENTICATED")
    }

    const refund = await request(app)
      .post("/api/v1/admin/payments/pay_unknown/refund")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("x-order-token", token)
      .send({ amountMinor: 100, reason: "guest override" })
    expect(refund.status).toBe(401)
  })

  test("forged and expired session cookies are rejected", async () => {
    const tenant = await createSignedInTenant({ slug: "forged-session" })
    const raw = tenant.cookie.slice("rmp.session_token=".length)
    const token = raw.split(".")[0]
    const forged = "rmp.session_token=" + token + ".deadbeef"

    const forgedRes = await request(app)
      .get("/api/v1/context")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", forged)
    expect(forgedRes.status).toBe(401)
    expect(forgedRes.body.error.code).toBe("UNAUTHENTICATED")

    const forgedAdmin = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", forged)
    expect(forgedAdmin.status).toBe(401)

    const expiredCookie = await signInCookie(tenant.userId, {
      expiresAt: new Date(Date.now() - 60_000),
    })
    const expiredRes = await request(app)
      .get("/api/v1/context")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", expiredCookie)
    expect(expiredRes.status).toBe(401)
    expect(expiredRes.body.error.code).toBe("UNAUTHENTICATED")
  })
})

describe("money input and refund safety", () => {
  test("rejects negative, fractional, oversized and client-supplied prices", async () => {
    const tenant = await createSignedInTenant({ slug: "money-limits" })
    await createBranch(tenant.organizationId)
    const itemId = await seedMenu(tenant)

    const quote = (body: unknown) =>
      request(app)
        .post("/api/v1/storefront/quote")
        .set("Host", tenantHost(tenant.slug))
        .set("Origin", tenantOrigin(tenant.slug))
        .send(body as object)

    for (const quantity of [0, -1, 21, 1_000_000, 1.5]) {
      const res = await quote({
        items: [{ menuItemId: itemId, quantity }],
      })
      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe("VALIDATION_ERROR")
    }

    const priceInjection = await quote({
      items: [{ menuItemId: itemId, quantity: 1, unitPriceMinor: 1 }],
    })
    expect(priceInjection.status).toBe(400)
    expect(priceInjection.body.error.code).toBe("VALIDATION_ERROR")

    const fixture = await setupOrderFixture("money-order")
    const capture = (body: unknown) =>
      request(app)
        .post(`/api/v1/waiter/orders/${fixture.orderId}/payments`)
        .set("Host", tenantHost(fixture.tenant.slug))
        .set("Origin", tenantOrigin(fixture.tenant.slug))
        .set("Cookie", fixture.tenant.cookie)
        .set("Idempotency-Key", "money-capture-key")
        .send(body as object)

    for (const amountMinor of [-100, 0, 10_000_001, Number.MAX_SAFE_INTEGER, 12.5]) {
      const res = await capture({ method: "cash", amountMinor })
      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe("VALIDATION_ERROR")
    }

    const ticket = await request(app)
      .post(`/api/v1/waiter/orders/${fixture.orderId}/items`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "money-items-key")
      .send({ items: [{ menuItemId: fixture.itemId, quantity: 1, unitPriceMinor: 1 }] })
    expect(ticket.status).toBe(400)
    expect(ticket.body.error.code).toBe("VALIDATION_ERROR")
  })

  test("refunds cannot exceed the captured amount and are admin-only", async () => {
    const fixture = await setupOrderFixture("refund-safety")
    const captured = await request(app)
      .post(`/api/v1/waiter/orders/${fixture.orderId}/payments`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "refund-capture-key")
      .send({ method: "cash", amountMinor: fixture.totalMinor })
    expect(captured.status).toBe(201)
    const paymentId = captured.body.data.payment.id as string

    const refund = (amountMinor: number, cookie = fixture.tenant.cookie) =>
      request(app)
        .post(`/api/v1/admin/payments/${paymentId}/refund`)
        .set("Host", tenantHost(fixture.tenant.slug))
        .set("Origin", tenantOrigin(fixture.tenant.slug))
        .set("Cookie", cookie)
        .send({ amountMinor, reason: "manual refund" })

    for (const amountMinor of [-1, 0, 10_000_001, fixture.totalMinor + 1]) {
      const res = await refund(amountMinor)
      expect(res.status).toBe(400)
      expect(res.body.error.code).toBe("VALIDATION_ERROR")
    }

    const manager = await createSignedInTenant({
      slug: "refund-manager",
      roles: ["Manager"],
    })
    const forbidden = await refund(100, manager.cookie)
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe("FORBIDDEN")

    const first = await refund(600)
    expect(first.status).toBe(200)
    expect(first.body.data.balance.refundedMinor).toBe(600)

    const over = await refund(600)
    expect(over.status).toBe(400)
    expect(over.body.error.code).toBe("VALIDATION_ERROR")

    const rest = await refund(fixture.totalMinor - 600)
    expect(rest.status).toBe(200)
    expect(rest.body.data.balance.refundedMinor).toBe(fixture.totalMinor)

    const extra = await refund(1)
    expect(extra.status).toBe(400)

    const order = await request(app)
      .get(`/api/v1/admin/orders/${fixture.orderId}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(order.body.data.paymentStatus).toBe("refunded")

    const refundCount = await prisma.payment.count({
      where: { orderId: fixture.orderId, type: "refund" },
    })
    expect(refundCount).toBe(2)
  })

  test("payment capture and refund replay on the same idempotency key", async () => {
    const fixture = await setupOrderFixture("replay-safety")
    const captureBody = { method: "cash", amountMinor: fixture.totalMinor }

    const capture = (body: object, key: string) =>
      request(app)
        .post(`/api/v1/waiter/orders/${fixture.orderId}/payments`)
        .set("Host", tenantHost(fixture.tenant.slug))
        .set("Origin", tenantOrigin(fixture.tenant.slug))
        .set("Cookie", fixture.tenant.cookie)
        .set("Idempotency-Key", key)
        .send(body)

    const first = await capture(captureBody, "replay-capture-key")
    expect(first.status).toBe(201)
    const replay = await capture(captureBody, "replay-capture-key")
    expect(replay.status).toBe(201)
    expect(replay.body.data.payment.id).toBe(first.body.data.payment.id)

    const conflict = await capture(
      { method: "card", amountMinor: 100 },
      "replay-capture-key",
    )
    expect(conflict.status).toBe(409)
    expect(conflict.body.error.code).toBe("IDEMPOTENCY_CONFLICT")

    const paymentCount = await prisma.payment.count({
      where: { orderId: fixture.orderId, type: "payment" },
    })
    expect(paymentCount).toBe(1)

    const paymentId = first.body.data.payment.id as string
    const refund = (amountMinor: number, key?: string) => {
      const req = request(app)
        .post(`/api/v1/admin/payments/${paymentId}/refund`)
        .set("Host", tenantHost(fixture.tenant.slug))
        .set("Origin", tenantOrigin(fixture.tenant.slug))
        .set("Cookie", fixture.tenant.cookie)
      if (key) req.set("Idempotency-Key", key)
      return req.send({ amountMinor, reason: "replay refund" })
    }

    const refunded = await refund(100, "replay-refund-key")
    expect(refunded.status).toBe(200)
    const refundReplay = await refund(100, "replay-refund-key")
    expect(refundReplay.status).toBe(200)
    expect(refundReplay.body.data.payment.id).toBe(refunded.body.data.payment.id)

    const refundConflict = await refund(200, "replay-refund-key")
    expect(refundConflict.status).toBe(409)
    expect(refundConflict.body.error.code).toBe("IDEMPOTENCY_CONFLICT")

    const refundCount = await prisma.payment.count({
      where: { orderId: fixture.orderId, type: "refund" },
    })
    expect(refundCount).toBe(1)
  })
})
