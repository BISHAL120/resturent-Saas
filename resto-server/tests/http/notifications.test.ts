import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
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
  resetRateLimits()
})

async function setup(slug = "notify-tenant") {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId)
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
      name: "Ribeye",
      priceMinor: 1000,
      station: "Kitchen",
      updatedAt: new Date(),
    },
    select: { id: true },
  })
  return { tenant, branch, itemId: item.id }
}

type Fixture = Awaited<ReturnType<typeof setup>>

function header(fixture: Fixture) {
  return {
    Host: tenantHost(fixture.tenant.slug),
    Origin: tenantOrigin(fixture.tenant.slug),
    Cookie: fixture.tenant.cookie,
  }
}

async function placeOrder(fixture: Fixture, key: string) {
  return request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Idempotency-Key", key)
    .send({
      channel: "takeaway",
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      guestName: "Notify Guest",
      guestPhone: "+8801700000123",
    })
}

async function notifications(fixture: Fixture, query = "") {
  return request(app)
    .get("/api/v1/staff/notifications" + query)
    .set(header(fixture))
}

async function unreadCount(fixture: Fixture) {
  return request(app)
    .get("/api/v1/staff/notifications/unread-count")
    .set(header(fixture))
}

describe("staff notifications", () => {
  test("records order lifecycle and service requests once, and tracks read state", async () => {
    const fixture = await setup()

    const placed = await placeOrder(fixture, "notify-order-1")
    expect(placed.status).toBe(201)
    const reference = placed.body.data.order.publicReference as string
    const orderId = placed.body.data.order.id as string
    const token = placed.body.data.trackingToken as string

    const replay = await placeOrder(fixture, "notify-order-1")
    expect(replay.status).toBe(201)
    expect(replay.body.data.order.id).toBe(orderId)

    const accepted = await request(app)
      .post(`/api/v1/manager/orders/${orderId}/accept`)
      .set(header(fixture))
    expect(accepted.status).toBe(200)

    const service = await request(app)
      .post(`/api/v1/storefront/orders/${reference}/service-requests`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("x-order-token", token)
      .send({ type: "water" })
    expect(service.status).toBe(201)

    const list = await notifications(fixture)
    expect(list.status).toBe(200)
    const items = list.body.data as Array<{ id: string; type: string; title: string }>
    expect(items).toHaveLength(3)
    expect(items.filter((item) => item.type === "order_status")).toHaveLength(2)
    expect(items.filter((item) => item.type === "service_request")).toHaveLength(1)

    const count = await unreadCount(fixture)
    expect(count.body.data.count).toBe(3)

    const unread = await notifications(fixture, "?unread=true")
    expect(unread.body.data).toHaveLength(3)

    const marked = await request(app)
      .post(`/api/v1/staff/notifications/${items[0]!.id}/read`)
      .set(header(fixture))
    expect(marked.status).toBe(200)
    expect((await unreadCount(fixture)).body.data.count).toBe(2)

    const markedAll = await request(app)
      .post("/api/v1/staff/notifications/read-all")
      .set(header(fixture))
    expect(markedAll.status).toBe(200)
    expect((await unreadCount(fixture)).body.data.count).toBe(0)
    expect((await notifications(fixture, "?unread=true")).body.data).toHaveLength(0)
  })

  test("isolates notifications per tenant and enforces staff auth", async () => {
    const fixture = await setup("notify-tenant-a")
    expect((await placeOrder(fixture, "notify-iso-1")).status).toBe(201)

    const other = await setup("notify-tenant-b")
    const otherList = await notifications(other)
    expect(otherList.status).toBe(200)
    expect(otherList.body.data).toHaveLength(0)
    expect((await unreadCount(other)).body.data.count).toBe(0)

    const anonymous = await request(app)
      .get("/api/v1/staff/notifications")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
    expect(anonymous.status).toBe(401)

    const waiterUser = await createUser()
    await addMember(fixture.tenant.organizationId, waiterUser.id, ["Waiter"])
    const waiterCookie = await signInCookie(waiterUser.id)
    const asWaiter = await request(app)
      .get("/api/v1/staff/notifications")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", waiterCookie)
    expect(asWaiter.status).toBe(200)
    expect(asWaiter.body.data.length).toBeGreaterThan(0)
  })
})
