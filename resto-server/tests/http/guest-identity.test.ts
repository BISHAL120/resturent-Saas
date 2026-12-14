import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

const VISITOR = "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10"

beforeEach(async () => {
  await resetDatabase()
})

async function setup() {
  const tenant = await createSignedInTenant({ slug: "identity-tenant" })
  const branch = await createBranch(tenant.organizationId, {
    taxRateBps: 825,
    serviceChargeBps: 0,
  })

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
      priceMinor: 1000,
      station: "Grill",
    })
  expect(item.status).toBe(201)

  const table = await request(app)
    .post("/api/v1/admin/tables")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ label: "T1", seats: 4, branchId: branch.id })
  expect(table.status).toBe(201)

  return {
    tenant,
    itemId: item.body.data.id as string,
    tableId: table.body.data.id as string,
  }
}

function guest(slug: string) {
  return {
    get: (path: string, headers: Record<string, string> = {}) =>
      request(app).get(path).set("Host", tenantHost(slug)).set(headers),
    post: (path: string, body?: unknown) =>
      request(app)
        .post(path)
        .set("Host", tenantHost(slug))
        .set("Origin", tenantOrigin(slug))
        .send(body as object | undefined),
  }
}

async function placeGuestOrder(
  fixture: Awaited<ReturnType<typeof setup>>,
  input: {
    key: string
    visitorId?: string
    guestName?: string
    guestPhone?: string
    guestEmail?: string
  },
) {
  return request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Idempotency-Key", input.key)
    .send({
      tableId: fixture.tableId,
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      ...(input.visitorId ? { visitorId: input.visitorId } : {}),
      ...(input.guestName ? { guestName: input.guestName } : {}),
      ...(input.guestPhone ? { guestPhone: input.guestPhone } : {}),
      ...(input.guestEmail ? { guestEmail: input.guestEmail } : {}),
    })
}

async function completeOrder(
  fixture: Awaited<ReturnType<typeof setup>>,
  order: { id: string; items: Array<{ id: string }>; totalMinor: number },
  paymentKey: string,
) {
  await request(app)
    .post(`/api/v1/manager/orders/${order.id}/accept`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
    .expect(200)

  const itemId = order.items[0]!.id
  await request(app)
    .post(`/api/v1/kitchen/items/${itemId}/start`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
    .expect(200)

  await request(app)
    .post(`/api/v1/kitchen/items/${itemId}/ready`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
    .expect(200)

  await request(app)
    .post(`/api/v1/waiter/orders/${order.id}/items/${itemId}/serve`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
    .expect(200)

  return request(app)
    .post(`/api/v1/waiter/orders/${order.id}/payments`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
    .set("Idempotency-Key", paymentKey)
    .send({ method: "cash", amountMinor: order.totalMinor })
}

describe("guest identity", () => {
  test("links an order to a customer by visitorId and attaches contact details", async () => {
    const fixture = await setup()

    const placed = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "identity-order-12345")
      .send({
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR,
        guestName: "Ayesha Guest",
        guestPhone: "+8801700000000",
        guestEmail: "guest@example.com",
      })
    expect(placed.status).toBe(201)

    const customer = await prisma.customer.findUnique({
      where: {
        organizationId_visitorId: {
          organizationId: fixture.tenant.organizationId,
          visitorId: VISITOR,
        },
      },
    })
    expect(customer).not.toBeNull()
    expect(customer?.name).toBe("Ayesha Guest")
    expect(customer?.phone).toBe("+8801700000000")
    expect(customer?.email).toBe("guest@example.com")
    expect(customer?.visitCount).toBe(0)
    expect(customer?.totalSpentMinor).toBe(0)

    const order = await prisma.order.findUnique({
      where: { id: placed.body.data.order.id },
      select: { customerId: true },
    })
    expect(order?.customerId).toBe(customer?.id)

    const replay = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "identity-order-12345")
      .send({
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR,
        guestName: "Ayesha Guest",
        guestPhone: "+8801700000000",
        guestEmail: "guest@example.com",
      })
    expect(replay.status).toBe(201)
    expect(replay.body.data.order.id).toBe(placed.body.data.order.id)

    expect(
      await prisma.customer.count({
        where: { organizationId: fixture.tenant.organizationId, visitorId: VISITOR },
      }),
    ).toBe(1)
  })

  test("counts completed orders once, even across idempotent retries", async () => {
    const fixture = await setup()

    const placed = await placeGuestOrder(fixture, {
      key: "stats-order-12345",
      visitorId: VISITOR,
      guestName: "Stats Guest",
    })
    expect(placed.status).toBe(201)

    const order = placed.body.data.order as {
      id: string
      totalMinor: number
      items: Array<{ id: string }>
    }

    const paid = await completeOrder(fixture, order, "stats-payment-12345")
    expect(paid.status).toBe(201)

    const customer = async () =>
      prisma.customer.findUnique({
        where: {
          organizationId_visitorId: {
            organizationId: fixture.tenant.organizationId,
            visitorId: VISITOR,
          },
        },
        select: { visitCount: true, totalSpentMinor: true, lastVisitAt: true },
      })

    const afterCompletion = await customer()
    expect(afterCompletion?.visitCount).toBe(1)
    expect(afterCompletion?.totalSpentMinor).toBe(order.totalMinor)
    expect(afterCompletion?.lastVisitAt).not.toBeNull()

    const paymentReplay = await request(app)
      .post(`/api/v1/waiter/orders/${order.id}/payments`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "stats-payment-12345")
      .send({ method: "cash", amountMinor: order.totalMinor })
    expect(paymentReplay.status).toBe(201)

    const orderReplay = await placeGuestOrder(fixture, {
      key: "stats-order-12345",
      visitorId: VISITOR,
      guestName: "Stats Guest",
    })
    expect(orderReplay.status).toBe(201)

    const afterReplays = await customer()
    expect(afterReplays?.visitCount).toBe(1)
    expect(afterReplays?.totalSpentMinor).toBe(order.totalMinor)

    const second = await placeGuestOrder(fixture, {
      key: "stats-order-67890",
      visitorId: VISITOR,
    })
    expect(second.status).toBe(201)
    const secondPaid = await completeOrder(
      fixture,
      second.body.data.order as {
        id: string
        totalMinor: number
        items: Array<{ id: string }>
      },
      "stats-payment-67890",
    )
    expect(secondPaid.status).toBe(201)

    const afterSecond = await customer()
    expect(afterSecond?.visitCount).toBe(2)
    expect(afterSecond?.totalSpentMinor).toBe(
      order.totalMinor + (second.body.data.order.totalMinor as number),
    )
  })

  test("rejects a malformed visitorId without creating a customer or order", async () => {
    const fixture = await setup()

    const placed = await placeGuestOrder(fixture, {
      key: "bad-visitor-12345",
      visitorId: "demo-visitor-ayesha",
    })
    expect(placed.status).toBe(400)
    expect(placed.body.error.code).toBe("VALIDATION_ERROR")
    expect(placed.body.error.details.fields.visitorId).toBeTruthy()

    expect(
      await prisma.customer.count({
        where: { organizationId: fixture.tenant.organizationId },
      }),
    ).toBe(0)
    expect(
      await prisma.order.count({
        where: { organizationId: fixture.tenant.organizationId },
      }),
    ).toBe(0)
  })

  test("returns only non-sensitive profile fields and never exposes contact history", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)

    const unknown = await api.get(
      "/api/v1/storefront/profile?visitorId=" + VISITOR,
    )
    expect(unknown.status).toBe(200)
    expect(unknown.body.data).toMatchObject({
      visitorId: VISITOR,
      known: false,
      displayName: null,
      visitCount: 0,
      verified: false,
      loyalty: { visits: 0, target: 5, remaining: 5 },
    })

    const attached = await api.post("/api/v1/storefront/profile", {
      visitorId: VISITOR,
      name: "Profile Guest",
      phone: "+8801711111111",
      email: "profile@example.com",
    })
    expect(attached.status).toBe(200)
    expect(attached.body.data.known).toBe(true)
    expect(attached.body.data.displayName).toBe("Profile Guest")
    expect(attached.body.data).not.toHaveProperty("phone")
    expect(attached.body.data).not.toHaveProperty("email")

    const placed = await placeGuestOrder(fixture, {
      key: "profile-order-12345",
      visitorId: VISITOR,
    })
    expect(placed.status).toBe(201)
    const token = placed.body.data.trackingToken as string

    const profile = await api.get(
      "/api/v1/storefront/profile?visitorId=" + VISITOR,
      { "x-order-token": token },
    )
    expect(profile.status).toBe(200)
    expect(profile.body.data).toEqual({
      visitorId: VISITOR,
      known: true,
      displayName: "Profile Guest",
      visitCount: 0,
      verified: true,
      loyalty: { visits: 0, target: 5, remaining: 5 },
    })

    const unverified = await api.get(
      "/api/v1/storefront/profile?visitorId=" + VISITOR,
    )
    expect(unverified.body.data.verified).toBe(false)

    const invalid = await api.get(
      "/api/v1/storefront/profile?visitorId=demo-visitor-ayesha",
    )
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR")
  })
})
