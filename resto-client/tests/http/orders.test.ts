import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { POST as createTableRoute } from "../../app/api/v1/admin/tables/route"
import { POST as createCategoryRoute } from "../../app/api/v1/admin/menu/categories/route"
import { POST as createItemRoute } from "../../app/api/v1/admin/menu/items/route"
import { POST as seatRoute } from "../../app/api/v1/waiter/tables/[tableId]/seat/route"
import { POST as createOrderRoute } from "../../app/api/v1/waiter/orders/route"
import { GET as getWaiterOrderRoute } from "../../app/api/v1/waiter/orders/[orderId]/route"
import { GET as listWaiterOrdersRoute } from "../../app/api/v1/waiter/orders/route"
import { POST as serveRoute } from "../../app/api/v1/waiter/orders/[orderId]/items/[itemId]/serve/route"
import { GET as managerOrdersRoute } from "../../app/api/v1/manager/orders/route"
import { POST as acceptRoute } from "../../app/api/v1/manager/orders/[orderId]/accept/route"
import { POST as cancelRoute } from "../../app/api/v1/manager/orders/[orderId]/cancel/route"
import { GET as adminOrdersRoute } from "../../app/api/v1/admin/orders/route"
import { GET as kitchenTicketsRoute } from "../../app/api/v1/kitchen/tickets/route"
import { POST as kitchenStartRoute } from "../../app/api/v1/kitchen/items/[itemId]/start/route"
import { POST as kitchenReadyRoute } from "../../app/api/v1/kitchen/items/[itemId]/ready/route"

import { resetDatabase } from "../helpers/db"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

type Tenant = Awaited<ReturnType<typeof createSignedInTenant>>

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

async function staffCookie(
  tenant: Tenant,
  roles: Array<"Manager" | "Waiter" | "Kitchen">,
): Promise<string> {
  const user = await createUser({
    email: roles.join("-").toLowerCase() + "-" + tenant.slug + "@test.local",
  })
  await addMember(tenant.organizationId, user.id, roles)
  return signInCookie(user.id)
}

async function setupRestaurant() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const waiter = await staffCookie(tenant, ["Waiter"])
  const manager = await staffCookie(tenant, ["Manager"])
  const kitchen = await staffCookie(tenant, ["Kitchen"])

  const tableResponse = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: tenant.cookie,
      body: { label: "Table 7", seats: 4 },
    }),
  )
  expectStatus(tableResponse, 201)
  const tableId = ((await jsonOf(tableResponse)).data as { id: string }).id

  const categoryResponse = await createCategoryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/categories"),
      method: "POST",
      cookie: tenant.cookie,
      body: { name: "Mains" },
    }),
  )
  const categoryId = ((await jsonOf(categoryResponse)).data as { id: string }).id

  const itemResponse = await createItemRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/items"),
      method: "POST",
      cookie: tenant.cookie,
      body: {
        categoryId,
        name: "Ribeye",
        priceMinor: 1000,
        station: "Grill",
      },
    }),
  )
  const itemId = ((await jsonOf(itemResponse)).data as { id: string }).id

  const seatResponse = await seatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + tableId + "/seat"),
      method: "POST",
      cookie: waiter,
      body: { guestCount: 2 },
    }),
    { params: Promise.resolve({ tableId }) },
  )
  expectStatus(seatResponse, 201)
  const sessionId = (
    (await jsonOf(seatResponse)).data as { session: { id: string } }
  ).session.id

  return { tenant, waiter, manager, kitchen, tableId, itemId, sessionId }
}

function orderRequest(
  ctx: Awaited<ReturnType<typeof setupRestaurant>>,
  key = "http-idem-0001",
  quantity = 2,
) {
  return createOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders"),
      method: "POST",
      cookie: ctx.waiter,
      headers: { "idempotency-key": key },
      body: {
        tableSessionId: ctx.sessionId,
        items: [{ menuItemId: ctx.itemId, quantity }],
      },
    }),
  )
}

beforeEach(async () => {
  await resetDatabase()
})

test("waiter order creation is priced server-side and idempotent", async () => {
  const ctx = await setupRestaurant()

  const response = await orderRequest(ctx)
  expectStatus(response, 201)
  const order = (await jsonOf(response)).data as {
    id: string
    publicReference: string
    subtotalMinor: number
    taxMinor: number
    totalMinor: number
    status: string
  }
  assert.equal(order.subtotalMinor, 2000)
  assert.equal(order.taxMinor, 165)
  assert.equal(order.totalMinor, 2165)
  assert.equal(order.status, "submitted")
  assert.match(order.publicReference, /^ORD-/)

  const replay = await orderRequest(ctx)
  expectStatus(replay, 201)
  assert.equal(((await jsonOf(replay)).data as { id: string }).id, order.id)
})

test("order creation requires an idempotency key", async () => {
  const ctx = await setupRestaurant()
  const response = await createOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders"),
      method: "POST",
      cookie: ctx.waiter,
      body: {
        tableSessionId: ctx.sessionId,
        items: [{ menuItemId: ctx.itemId, quantity: 1 }],
      },
    }),
  )
  expectStatus(response, 400)
  assert.equal((await errorOf(response)).code, "VALIDATION_ERROR")
})

test("order flows through accept, kitchen and service", async () => {
  const ctx = await setupRestaurant()
  const created = await orderRequest(ctx, "http-idem-0002")
  const orderId = ((await jsonOf(created)).data as { id: string }).id

  const accept = await acceptRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders/" + orderId + "/accept"),
      method: "POST",
      cookie: ctx.manager,
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(accept, 200)

  const tickets = await kitchenTicketsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/kitchen/tickets"), cookie: ctx.kitchen }),
  )
  expectStatus(tickets, 200)
  const stations = (await jsonOf(tickets)).data as Array<{
    station: string
    items: Array<{ id: string; orderId: string }>
  }>
  assert.equal(stations[0]?.station, "Grill")
  const kitchenItem = stations[0]?.items.find((item) => item.orderId === orderId)
  assert.ok(kitchenItem)

  const start = await kitchenStartRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/kitchen/items/" + kitchenItem.id + "/start"),
      method: "POST",
      cookie: ctx.kitchen,
    }),
    { params: Promise.resolve({ itemId: kitchenItem.id }) },
  )
  expectStatus(start, 200)

  const ready = await kitchenReadyRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/kitchen/items/" + kitchenItem.id + "/ready"),
      method: "POST",
      cookie: ctx.kitchen,
    }),
    { params: Promise.resolve({ itemId: kitchenItem.id }) },
  )
  expectStatus(ready, 200)

  const serve = await serveRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/waiter/orders/" + orderId + "/items/" + kitchenItem.id + "/serve",
      ),
      method: "POST",
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ orderId, itemId: kitchenItem.id }) },
  )
  expectStatus(serve, 200)
  assert.equal(((await jsonOf(serve)).data as { status: string }).status, "served")

  const fetched = await getWaiterOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders/" + orderId),
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(fetched, 200)
  assert.equal(((await jsonOf(fetched)).data as { status: string }).status, "served")
})

test("waiters list orders for their table session", async () => {
  const ctx = await setupRestaurant()
  const created = await orderRequest(ctx, "http-idem-session-list")
  const orderId = ((await jsonOf(created)).data as { id: string }).id

  const listed = await listWaiterOrdersRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/waiter/orders?tableSessionId=" + ctx.sessionId,
      ),
      cookie: ctx.waiter,
    }),
  )
  expectStatus(listed, 200)
  const page = (await jsonOf(listed)).data as { items: Array<{ id: string }> }
  assert.equal(page.items.length, 1)
  assert.equal(page.items[0]?.id, orderId)

  const managerForbidden = await listWaiterOrdersRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders"),
      cookie: ctx.manager,
    }),
  )
  expectStatus(managerForbidden, 403)
})

test("role boundaries and tenant scoping hold for orders", async () => {
  const ctx = await setupRestaurant()
  const created = await orderRequest(ctx, "http-idem-0003")
  const orderId = ((await jsonOf(created)).data as { id: string }).id

  const waiterAccept = await acceptRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders/" + orderId + "/accept"),
      method: "POST",
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(waiterAccept, 403)

  const kitchenCreate = await createOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders"),
      method: "POST",
      cookie: ctx.kitchen,
      headers: { "idempotency-key": "http-idem-0004" },
      body: {
        tableSessionId: ctx.sessionId,
        items: [{ menuItemId: ctx.itemId, quantity: 1 }],
      },
    }),
  )
  expectStatus(kitchenCreate, 403)

  const other = await setupRestaurant()
  const crossTenant = await getWaiterOrderRoute(
    apiRequest({
      url: url(other.tenant.slug, "/api/v1/waiter/orders/" + orderId),
      cookie: other.waiter,
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(crossTenant, 404)
})

test("managers and admins list orders; cancellation validates and sticks", async () => {
  const ctx = await setupRestaurant()
  const created = await orderRequest(ctx, "http-idem-0005")
  const orderId = ((await jsonOf(created)).data as { id: string }).id

  const list = await managerOrdersRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders?status=submitted"),
      cookie: ctx.manager,
    }),
  )
  expectStatus(list, 200)
  const page = (await jsonOf(list)).data as { items: unknown[] }
  assert.equal(page.items.length, 1)

  const adminList = await adminOrdersRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/orders"), cookie: ctx.tenant.cookie }),
  )
  expectStatus(adminList, 200)

  const invalid = await cancelRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders/" + orderId + "/cancel"),
      method: "POST",
      cookie: ctx.manager,
      body: { reason: "x" },
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(invalid, 400)

  const cancel = await cancelRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders/" + orderId + "/cancel"),
      method: "POST",
      cookie: ctx.manager,
      body: { reason: "Guest left before service" },
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(cancel, 200)
  assert.equal(((await jsonOf(cancel)).data as { status: string }).status, "cancelled")

  const again = await cancelRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/manager/orders/" + orderId + "/cancel"),
      method: "POST",
      cookie: ctx.manager,
      body: { reason: "Guest left before service" },
    }),
    { params: Promise.resolve({ orderId }) },
  )
  expectStatus(again, 409)
})