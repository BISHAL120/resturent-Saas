import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
})

async function setup() {
  const tenant = await createSignedInTenant({ slug: "storefront-tenant" })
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

  const table = await request(app)
    .post("/api/v1/admin/tables")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ label: "T1", seats: 4, branchId: branch.id })

  return {
    tenant,
    branch,
    itemId: item.body.data.id as string,
    tableId: table.body.data.id as string,
  }
}

function guest(slug: string) {
  return {
    get: (path: string) =>
      request(app).get(path).set("Host", tenantHost(slug)),
    post: (path: string, body?: unknown) =>
      request(app)
        .post(path)
        .set("Host", tenantHost(slug))
        .set("Origin", tenantOrigin(slug))
        .send(body as object | undefined),
  }
}

describe("storefront guest flow", () => {
  test("reads the menu, quotes and places an order with a tracking token", async () => {
    const fixture = await setup()
    const api = guest(fixture.tenant.slug)

    const menu = await api.get("/api/v1/storefront/menu")
    expect(menu.status).toBe(200)
    expect(menu.body.data.categories).toHaveLength(1)
    expect(menu.body.data.categories[0].items[0].name).toBe("Ribeye")

    const quote = await api.post("/api/v1/storefront/quote", {
      tableId: fixture.tableId,
      items: [{ menuItemId: fixture.itemId, quantity: 2 }],
    })
    expect(quote.status).toBe(200)
    expect(quote.body.data.subtotalMinor).toBe(2000)
    expect(quote.body.data.taxMinor).toBe(165)
    expect(quote.body.data.totalMinor).toBe(2165)

    const placed = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "guest-order-key-12345")
      .send({
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 2 }],
        guestName: "Guest One",
      })
    expect(placed.status).toBe(201)
    expect(placed.body.data.trackingToken).toBeTruthy()
    const reference = placed.body.data.order.publicReference as string
    const token = placed.body.data.trackingToken as string

    const tracked = await request(app)
      .get(`/api/v1/storefront/orders/${reference}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", token)
    expect(tracked.status).toBe(200)
    expect(tracked.body.data.order.publicReference).toBe(reference)
    expect(tracked.body.data.timeline.some((item: { done: boolean }) => item.done)).toBe(true)

    const badToken = await request(app)
      .get(`/api/v1/storefront/orders/${reference}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", "wrong-token")
    expect(badToken.status).toBe(404)

    const call = await request(app)
      .post(`/api/v1/storefront/orders/${reference}/service-requests`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("x-order-token", token)
      .send({ type: "water", note: "Extra glasses" })
    expect(call.status).toBe(201)

    const staff = await request(app)
      .get("/api/v1/waiter/service-requests")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(staff.status).toBe(200)
    expect(staff.body.data.items).toHaveLength(1)
  })

  test("guest order placement is idempotent", async () => {
    const fixture = await setup()
    const body = {
      tableId: fixture.tableId,
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
    }
    const key = "guest-replay-key-12345"

    const first = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", key)
      .send(body)
    expect(first.status).toBe(201)

    const replay = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", key)
      .send(body)
    expect(replay.status).toBe(201)
    expect(replay.body.data.order.id).toBe(first.body.data.order.id)
    expect(replay.body.data.trackingToken).toBe(first.body.data.trackingToken)
  })
})
