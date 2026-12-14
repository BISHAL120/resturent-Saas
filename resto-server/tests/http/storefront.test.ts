import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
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

  test("storefront branch returns the profile and live open state", async () => {
    const fixture = await setup()
    const managerCookie = await memberCookie(fixture, ["Manager"])
    const openHours = {
      sun: { open: "00:00", close: "23:59" },
      mon: { open: "00:00", close: "23:59" },
      tue: { open: "00:00", close: "23:59" },
      wed: { open: "00:00", close: "23:59" },
      thu: { open: "00:00", close: "23:59" },
      fri: { open: "00:00", close: "23:59" },
      sat: { open: "00:00", close: "23:59" },
    }

    const updated = await request(app)
      .patch(`/api/v1/admin/branches/${fixture.branch.id}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", managerCookie)
      .send({
        description: "All-day bistro",
        address: "12 Main Street",
        phone: "+15550100",
        email: "hello@acme.test",
        logoUrl: "https://acme.test/logo.png",
        bannerUrl: "https://acme.test/banner.png",
        openingHours: openHours,
        socialLinks: { instagram: "https://instagram.com/acme" },
      })
    expect(updated.status).toBe(200)
    expect(updated.body.data.description).toBe("All-day bistro")
    expect(updated.body.data.openingHours.mon).toEqual({
      open: "00:00",
      close: "23:59",
    })

    const open = await guest(fixture.tenant.slug).get("/api/v1/storefront/branch")
    expect(open.status).toBe(200)
    expect(open.body.data.name).toBe("Main Dining")
    expect(open.body.data.address).toBe("12 Main Street")
    expect(open.body.data.socialLinks.instagram).toBe(
      "https://instagram.com/acme",
    )
    expect(open.body.data.status.status).toBe("open")
    expect(open.body.data.status.isOpen).toBe(true)

    const closed = await request(app)
      .patch(`/api/v1/admin/branches/${fixture.branch.id}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", managerCookie)
      .send({ acceptingOrders: false })
    expect(closed.status).toBe(200)

    const paused = await guest(fixture.tenant.slug).get("/api/v1/storefront/branch")
    expect(paused.body.data.status.status).toBe("closed")
    expect(paused.body.data.status.reason).toBe("not_accepting_orders")
  })

  test("branch profile updates are admin/manager only", async () => {
    const fixture = await setup()
    const waiterCookie = await memberCookie(fixture, ["Waiter"])

    const forbidden = await request(app)
      .patch(`/api/v1/admin/branches/${fixture.branch.id}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", waiterCookie)
      .send({ description: "Nope" })
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe("FORBIDDEN")

    const invalid = await request(app)
      .patch(`/api/v1/admin/branches/${fixture.branch.id}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({ openingHours: { mon: { open: "9am", close: "22:00" } } })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR")
  })

  test("takeaway orders need no table and are stored as takeaway", async () => {
    const fixture = await setup()

    const placed = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "takeaway-key-12345")
      .send({
        channel: "takeaway",
        guestName: "Takeaway Guest",
        guestPhone: "+15550111",
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      })
    expect(placed.status).toBe(201)
    expect(placed.body.data.order.channel).toBe("takeaway")
    expect(placed.body.data.order.tableSessionId).toBeNull()

    const stored = await prisma.order.findUnique({
      where: { id: placed.body.data.order.id },
      select: { channel: true, tableSessionId: true },
    })
    expect(stored).toEqual({ channel: "takeaway", tableSessionId: null })
  })

  test("dine-in orders need a table and are stored as dine_in", async () => {
    const fixture = await setup()

    const placed = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "dine-in-key-12345")
      .send({
        channel: "dine_in",
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      })
    expect(placed.status).toBe(201)
    expect(placed.body.data.order.channel).toBe("dine_in")
    expect(placed.body.data.order.tableSessionId).toBeTruthy()

    const stored = await prisma.order.findUnique({
      where: { id: placed.body.data.order.id },
      select: { channel: true, tableSessionId: true },
    })
    expect(stored?.channel).toBe("dine_in")
    expect(stored?.tableSessionId).toBeTruthy()
  })

  test("rejects dine-in without a table and takeaway with a table", async () => {
    const fixture = await setup()

    const dineInNoTable = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "dine-in-missing-table-1")
      .send({
        channel: "dine_in",
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      })
    expect(dineInNoTable.status).toBe(400)
    expect(dineInNoTable.body.error.code).toBe("VALIDATION_ERROR")

    const takeawayWithTable = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Idempotency-Key", "takeaway-with-table-1")
      .send({
        channel: "takeaway",
        tableId: fixture.tableId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      })
    expect(takeawayWithTable.status).toBe(400)
    expect(takeawayWithTable.body.error.code).toBe("VALIDATION_ERROR")
  })

  test("featured flag is exposed on the guest menu", async () => {
    const fixture = await setup()
    const category = await prisma.menuCategory.findFirst({
      where: { organizationId: fixture.tenant.organizationId },
      select: { id: true },
    })
    const created = await request(app)
      .post("/api/v1/admin/menu/items")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({
        categoryId: category!.id,
        name: "Featured Dish",
        priceMinor: 500,
        featured: true,
      })
    expect(created.status).toBe(201)
    expect(created.body.data.featured).toBe(true)

    const menu = await guest(fixture.tenant.slug).get("/api/v1/storefront/menu")
    const items = menu.body.data.categories.flatMap(
      (row: { items: Array<{ name: string; featured: boolean }> }) => row.items,
    )
    expect(items.find((item: { name: string }) => item.name === "Featured Dish")).toMatchObject({
      featured: true,
    })
  })
})

async function memberCookie(
  fixture: { tenant: { organizationId: string } },
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">,
): Promise<string> {
  const user = await createUser()
  await addMember(fixture.tenant.organizationId, user.id, roles)
  return signInCookie(user.id)
}
