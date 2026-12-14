import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import { awardLoyaltyForOrderInTx } from "@/modules/loyalty"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

const VISITOR_A = "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10"
const VISITOR_B = "1b4e28ba-2fa1-4d3b-883f-0016d3cca427"

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
})

async function setup(slug = "loyalty-tenant") {
  const tenant = await createSignedInTenant({ slug })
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
    branch,
    itemId: item.body.data.id as string,
    tableId: table.body.data.id as string,
  }
}

function guest(slug: string) {
  return {
    get: (path: string, headers: Record<string, string> = {}) =>
      request(app).get(path).set("Host", tenantHost(slug)).set(headers),
    post: (path: string, body?: unknown, headers: Record<string, string> = {}) =>
      request(app)
        .post(path)
        .set("Host", tenantHost(slug))
        .set("Origin", tenantOrigin(slug))
        .set(headers)
        .send(body as object | undefined),
    patch: (path: string, body: unknown, headers: Record<string, string> = {}) =>
      request(app)
        .patch(path)
        .set("Host", tenantHost(slug))
        .set("Origin", tenantOrigin(slug))
        .set(headers)
        .send(body as object),
  }
}

type Fixture = Awaited<ReturnType<typeof setup>>
type Placed = {
  order: { id: string; publicReference: string; totalMinor: number; discountMinor: number }
  trackingToken: string
}

async function placeOrder(
  fixture: Fixture,
  input: { key: string; visitorId?: string; redeemLoyalty?: boolean },
): Promise<Placed> {
  const response = await request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Idempotency-Key", input.key)
    .send({
      tableId: fixture.tableId,
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      ...(input.visitorId ? { visitorId: input.visitorId } : {}),
      ...(input.redeemLoyalty ? { redeemLoyalty: true } : {}),
    })
  expect(response.status).toBe(201)
  return response.body.data as Placed
}

async function completeOrder(
  fixture: Fixture,
  order: { id: string; totalMinor: number },
  paymentKey: string,
) {
  const header = {
    Host: tenantHost(fixture.tenant.slug),
    Origin: tenantOrigin(fixture.tenant.slug),
    Cookie: fixture.tenant.cookie,
  }

  const full = await prisma.order.findUniqueOrThrow({
    where: { id: order.id },
    select: { items: { select: { id: true } } },
  })
  const itemId = full.items[0]!.id

  expect((await request(app).post(`/api/v1/manager/orders/${order.id}/accept`).set(header)).status).toBe(200)
  expect((await request(app).post(`/api/v1/kitchen/items/${itemId}/start`).set(header)).status).toBe(200)
  expect((await request(app).post(`/api/v1/kitchen/items/${itemId}/ready`).set(header)).status).toBe(200)
  expect(
    (await request(app).post(`/api/v1/waiter/orders/${order.id}/items/${itemId}/serve`).set(header))
      .status,
  ).toBe(200)

  return request(app)
    .post(`/api/v1/waiter/orders/${order.id}/payments`)
    .set(header)
    .set("Idempotency-Key", paymentKey)
    .send({ method: "cash", amountMinor: order.totalMinor })
}

async function customerFor(organizationId: string, visitorId: string) {
  return prisma.customer.findUniqueOrThrow({
    where: { organizationId_visitorId: { organizationId, visitorId } },
    select: { id: true },
  })
}

describe("loyalty", () => {
  test("earns exactly one stamp per completed order, even on retries", async () => {
    const fixture = await setup()
    const placed = await placeOrder(fixture, {
      key: "loyalty-earn-1",
      visitorId: VISITOR_A,
    })

    const paid = await completeOrder(fixture, placed.order, "loyalty-pay-1")
    expect(paid.status).toBe(201)

    const customer = await customerFor(fixture.tenant.organizationId, VISITOR_A)
    const earnRows = () =>
      prisma.loyaltyEntry.count({
        where: {
          organizationId: fixture.tenant.organizationId,
          customerId: customer.id,
          orderId: placed.order.id,
          reason: "order_completed",
        },
      })

    expect(await earnRows()).toBe(1)

    await prisma.$transaction((tx) =>
      awardLoyaltyForOrderInTx(tx, fixture.tenant.organizationId, placed.order.id, customer.id),
    )
    await prisma.$transaction((tx) =>
      awardLoyaltyForOrderInTx(tx, fixture.tenant.organizationId, placed.order.id, customer.id),
    )
    expect(await earnRows()).toBe(1)

    const status = await guest(fixture.tenant.slug).get(
      "/api/v1/storefront/loyalty?visitorId=" + VISITOR_A,
    )
    expect(status.status).toBe(200)
    expect(status.body.data).toMatchObject({
      visitorId: VISITOR_A,
      known: true,
      stamps: 1,
      target: 5,
      rewardsAvailable: 0,
      canRedeem: false,
      lifetimeEarned: 1,
    })
  })

  test("does not redeem before five stamps", async () => {
    const fixture = await setup()
    await placeOrder(fixture, { key: "loyalty-insufficient-1", visitorId: VISITOR_A })

    const orderCountBefore = await prisma.order.count({
      where: { organizationId: fixture.tenant.organizationId },
    })

    const response = await guest(fixture.tenant.slug).post(
      "/api/v1/storefront/orders",
      {
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR_A,
        redeemLoyalty: true,
      },
      { "Idempotency-Key": "loyalty-insufficient-2" },
    )

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe("VALIDATION_ERROR")
    expect(response.body.error.details.fields.redeemLoyalty).toBeTruthy()

    expect(
      await prisma.order.count({
        where: { organizationId: fixture.tenant.organizationId },
      }),
    ).toBe(orderCountBefore)
    expect(
      await prisma.loyaltyEntry.count({
        where: { organizationId: fixture.tenant.organizationId, stampsDelta: { lt: 0 } },
      }),
    ).toBe(0)
  })

  test("redeems once, deducts stamps and never lets the balance go negative", async () => {
    const fixture = await setup()
    const first = await placeOrder(fixture, {
      key: "loyalty-redeem-bootstrap",
      visitorId: VISITOR_A,
    })
    const customer = await customerFor(fixture.tenant.organizationId, VISITOR_A)

    await prisma.loyaltyEntry.create({
      data: {
        organizationId: fixture.tenant.organizationId,
        customerId: customer.id,
        orderId: null,
        stampsDelta: 5,
        reason: "test_bonus",
      },
    })

    const quote = await guest(fixture.tenant.slug).post("/api/v1/storefront/quote", {
      tableId: fixture.tableId,
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      visitorId: VISITOR_A,
      redeemLoyalty: true,
    })
    expect(quote.status).toBe(200)
    expect(quote.body.data.loyaltyDiscountMinor).toBe(100)
    expect(quote.body.data.discountMinor).toBe(100)
    expect(quote.body.data.totalMinor).toBe(983)

    const redeemed = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "loyalty-redeem-1")
      .send({
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR_A,
        redeemLoyalty: true,
      })
    expect(redeemed.status).toBe(201)
    expect(redeemed.body.data.order.discountMinor).toBe(100)
    expect(redeemed.body.data.order.totalMinor).toBe(983)

    const redeemRows = () =>
      prisma.loyaltyEntry.count({
        where: {
          organizationId: fixture.tenant.organizationId,
          customerId: customer.id,
          reason: "reward_redeemed",
        },
      })
    expect(await redeemRows()).toBe(1)

    const balance = await prisma.loyaltyEntry.aggregate({
      where: { organizationId: fixture.tenant.organizationId, customerId: customer.id },
      _sum: { stampsDelta: true },
    })
    expect(balance._sum.stampsDelta).toBe(0)

    const replay = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "loyalty-redeem-1")
      .send({
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR_A,
        redeemLoyalty: true,
      })
    expect(replay.status).toBe(201)
    expect(replay.body.data.order.id).toBe(redeemed.body.data.order.id)
    expect(await redeemRows()).toBe(1)

    const second = await guest(fixture.tenant.slug).post(
      "/api/v1/storefront/orders",
      {
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
        visitorId: VISITOR_A,
        redeemLoyalty: true,
      },
      { "Idempotency-Key": "loyalty-redeem-2" },
    )
    expect(second.status).toBe(400)
    expect(second.body.error.code).toBe("VALIDATION_ERROR")
    expect(await redeemRows()).toBe(1)

    const finalBalance = await prisma.loyaltyEntry.aggregate({
      where: { organizationId: fixture.tenant.organizationId, customerId: customer.id },
      _sum: { stampsDelta: true },
    })
    expect(finalBalance._sum.stampsDelta).toBe(0)
    expect(first.order.id).toBeTruthy()
  })
})

describe("reviews", () => {
  test("rejects unknown orders, wrong tokens and unfinished orders", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)

    const unknown = await api.post("/api/v1/storefront/orders/ORD-NOPE/review", {
      rating: 5,
    })
    expect(unknown.status).toBe(404)
    expect(unknown.body.error.code).toBe("NOT_FOUND")

    const placed = await placeOrder(fixture, { key: "review-pending-1", visitorId: VISITOR_A })

    const wrongToken = await api.post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 5 },
      { "x-order-token": "not-the-token" },
    )
    expect(wrongToken.status).toBe(404)

    const notCompleted = await api.post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 5 },
      { "x-order-token": placed.trackingToken },
    )
    expect(notCompleted.status).toBe(409)
    expect(notCompleted.body.error.code).toBe("STATE_CONFLICT")
    expect(notCompleted.body.error.message).toContain("completed")
  })

  test("accepts one review per completed order and lets admins hide it", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)
    const placed = await placeOrder(fixture, { key: "review-complete-1", visitorId: VISITOR_A })
    expect((await completeOrder(fixture, placed.order, "review-pay-1")).status).toBe(201)

    const submitted = await api.post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 5, text: "  Great food.  " },
      { "x-order-token": placed.trackingToken },
    )
    expect(submitted.status).toBe(201)
    expect(submitted.body.data).toMatchObject({
      rating: 5,
      text: "Great food.",
      status: "visible",
    })

    const duplicate = await api.post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 4 },
      { "x-order-token": placed.trackingToken },
    )
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe("STATE_CONFLICT")

    const listed = await api.get("/api/v1/storefront/reviews")
    expect(listed.status).toBe(200)
    expect(listed.body.data.count).toBe(1)
    expect(listed.body.data.average).toBe(5)
    expect(listed.body.data.items[0].text).toBe("Great food.")

    const tracked = await request(app)
      .get(`/api/v1/storefront/orders/${placed.order.publicReference}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", placed.trackingToken)
    expect(tracked.body.data.review).toMatchObject({ rating: 5, status: "visible" })

    const admin = await request(app)
      .get("/api/v1/admin/reviews")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(admin.status).toBe(200)
    expect(admin.body.data.items).toHaveLength(1)
    expect(admin.body.data.items[0].orderReference).toBe(placed.order.publicReference)
    const reviewId = admin.body.data.items[0].id as string

    const hidden = await request(app)
      .patch(`/api/v1/admin/reviews/${reviewId}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({ status: "hidden" })
    expect(hidden.status).toBe(200)
    expect(hidden.body.data.status).toBe("hidden")

    const afterHide = await api.get("/api/v1/storefront/reviews")
    expect(afterHide.body.data.count).toBe(0)
    expect(afterHide.body.data.average).toBeNull()
    expect(afterHide.body.data.items).toHaveLength(0)

    const hiddenAdmin = await request(app)
      .get("/api/v1/admin/reviews?status=hidden")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(hiddenAdmin.body.data.items).toHaveLength(1)
  })

  test("accepts a review from the linked visitor without a token", async () => {
    const fixture = await setup()
    const placed = await placeOrder(fixture, { key: "review-visitor-1", visitorId: VISITOR_A })
    expect((await completeOrder(fixture, placed.order, "review-pay-2")).status).toBe(201)

    const submitted = await guest(fixture.tenant.slug).post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 4, visitorId: VISITOR_A },
    )
    expect(submitted.status).toBe(201)
    expect(submitted.body.data.rating).toBe(4)

    const otherVisitor = await guest(fixture.tenant.slug).post(
      `/api/v1/storefront/orders/${placed.order.publicReference}/review`,
      { rating: 1, visitorId: VISITOR_B },
    )
    expect(otherVisitor.status).toBe(404)
  })
})

describe("guest order history and profile", () => {
  test("returns only the visitor's own orders, paginated, with reorder data", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)

    const first = await placeOrder(fixture, { key: "history-a-1", visitorId: VISITOR_A })
    const second = await placeOrder(fixture, { key: "history-a-2", visitorId: VISITOR_A })
    const third = await placeOrder(fixture, { key: "history-a-3", visitorId: VISITOR_A })
    const other = await placeOrder(fixture, { key: "history-b-1", visitorId: VISITOR_B })

    const pageOne = await api.get(
      "/api/v1/storefront/orders?visitorId=" + VISITOR_A + "&limit=2",
    )
    expect(pageOne.status).toBe(200)
    expect(pageOne.body.data.items).toHaveLength(2)
    expect(pageOne.body.data.nextCursor).toBeTruthy()

    const pageTwo = await api.get(
      "/api/v1/storefront/orders?visitorId=" +
        VISITOR_A +
        "&limit=2&cursor=" +
        encodeURIComponent(pageOne.body.data.nextCursor),
    )
    expect(pageTwo.status).toBe(200)
    expect(pageTwo.body.data.items).toHaveLength(1)

    const references = [
      ...pageOne.body.data.items,
      ...pageTwo.body.data.items,
    ].map((order: { reference: string }) => order.reference)
    expect(new Set(references)).toEqual(
      new Set([first, second, third].map((order) => order.order.publicReference)),
    )

    const otherHistory = await api.get(
      "/api/v1/storefront/orders?visitorId=" + VISITOR_B,
    )
    expect(otherHistory.body.data.items).toHaveLength(1)
    expect(otherHistory.body.data.items[0].reference).toBe(other.order.publicReference)

    const item = pageOne.body.data.items[0].items[0]
    expect(item).toMatchObject({
      menuItemId: fixture.itemId,
      name: "Ribeye",
      quantity: 1,
      available: true,
      currentPriceMinor: 1000,
    })
    expect(JSON.stringify(pageOne.body.data)).not.toContain("guestPhone")
    expect(JSON.stringify(pageOne.body.data)).not.toContain("guestName")
    expect(pageOne.body.data.items[0]).not.toHaveProperty("token")
  })

  test("isolates history between tenants", async () => {
    const fixture = await setup("history-tenant-a")
    await placeOrder(fixture, { key: "history-tenant-a-1", visitorId: VISITOR_A })

    const otherTenant = await setup("history-tenant-b")
    const response = await guest(otherTenant.tenant.slug).get(
      "/api/v1/storefront/orders?visitorId=" + VISITOR_A,
    )
    expect(response.status).toBe(200)
    expect(response.body.data.items).toHaveLength(0)
    expect(response.body.data.nextCursor).toBeNull()
  })

  test("unlocks attached contact details only with an order token", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)
    const placed = await placeOrder(fixture, { key: "profile-contact-1", visitorId: VISITOR_A })

    const attached = await api.post("/api/v1/storefront/profile", {
      visitorId: VISITOR_A,
      name: "Ayesha Guest",
      phone: "+8801700000009",
      email: "ayesha@example.com",
    })
    expect(attached.status).toBe(200)

    const locked = await api.get(
      "/api/v1/storefront/profile/contact?visitorId=" + VISITOR_A,
    )
    expect(locked.status).toBe(200)
    expect(locked.body.data).toMatchObject({
      unlocked: false,
      name: null,
      phone: null,
      email: null,
    })

    const unlocked = await api.get(
      "/api/v1/storefront/profile/contact?visitorId=" + VISITOR_A,
      { "x-order-token": placed.trackingToken },
    )
    expect(unlocked.status).toBe(200)
    expect(unlocked.body.data).toMatchObject({
      unlocked: true,
      name: "Ayesha Guest",
      phone: "+8801700000009",
      email: "ayesha@example.com",
    })
  })
})
