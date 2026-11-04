import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { POST as createTableRoute } from "../../app/api/v1/admin/tables/route"
import { POST as createCategoryRoute } from "../../app/api/v1/admin/menu/categories/route"
import { POST as createItemRoute } from "../../app/api/v1/admin/menu/items/route"
import { GET as storefrontMenuRoute } from "../../app/api/v1/storefront/menu/route"
import { POST as storefrontQuoteRoute } from "../../app/api/v1/storefront/quote/route"
import { POST as storefrontOrderRoute } from "../../app/api/v1/storefront/orders/route"
import { GET as storefrontTrackRoute } from "../../app/api/v1/storefront/orders/[reference]/route"
import { POST as storefrontCallRoute } from "../../app/api/v1/storefront/orders/[reference]/service-requests/route"
import { GET as waiterRequestsRoute } from "../../app/api/v1/waiter/service-requests/route"
import { POST as acknowledgeRoute } from "../../app/api/v1/waiter/service-requests/[requestId]/acknowledge/route"
import { POST as resolveRoute } from "../../app/api/v1/waiter/service-requests/[requestId]/resolve/route"

import { resetDatabase } from "../helpers/db"
import { resetRateLimits } from "../../lib/platform/rate-limit"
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

async function waiterCookie(tenant: Tenant): Promise<string> {
  const user = await createUser({ email: "waiter-sf-" + tenant.slug + "@test.local" })
  await addMember(tenant.organizationId, user.id, ["Waiter"])
  return signInCookie(user.id)
}

async function setup() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })

  const tableResponse = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: tenant.cookie,
      body: { label: "Table 9", seats: 4 },
    }),
  )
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
      body: { categoryId, name: "Ribeye", priceMinor: 1000, station: "Grill" },
    }),
  )
  const itemId = ((await jsonOf(itemResponse)).data as { id: string }).id

  return { tenant, tableId, itemId, waiter: await waiterCookie(tenant) }
}

function place(ctx: Awaited<ReturnType<typeof setup>>, key = "guest-http-0001") {
  return storefrontOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/orders"),
      method: "POST",
      headers: { "idempotency-key": key },
      body: {
        tableId: ctx.tableId,
        items: [{ menuItemId: ctx.itemId, quantity: 2 }],
        guestName: "Guest",
      },
    }),
  )
}

beforeEach(async () => {
  resetRateLimits()
  await resetDatabase()
})

test("guest menu and quote are public on a tenant host", async () => {
  const ctx = await setup()

  const menu = await storefrontMenuRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/storefront/menu") }),
  )
  expectStatus(menu, 200)
  const menuData = (await jsonOf(menu)).data as {
    currency: string
    categories: Array<{ items: unknown[] }>
  }
  assert.equal(menuData.currency, "USD")
  assert.equal(menuData.categories.length, 1)
  assert.equal(menuData.categories[0]?.items.length, 1)

  const quote = await storefrontQuoteRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/quote"),
      method: "POST",
      body: { tableId: ctx.tableId, items: [{ menuItemId: ctx.itemId, quantity: 2 }] },
    }),
  )
  expectStatus(quote, 200)
  const totals = (await jsonOf(quote)).data as { totalMinor: number }
  assert.equal(totals.totalMinor, 2000)

  const unknownHost = await storefrontMenuRoute(
    apiRequest({ url: url("nope", "/api/v1/storefront/menu") }),
  )
  expectStatus(unknownHost, 404)
})

test("guest order requires a key, is idempotent and returns a tracking token", async () => {
  const ctx = await setup()

  const noKey = await storefrontOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/orders"),
      method: "POST",
      body: {
        tableId: ctx.tableId,
        items: [{ menuItemId: ctx.itemId, quantity: 1 }],
      },
    }),
  )
  expectStatus(noKey, 400)

  const first = await place(ctx)
  expectStatus(first, 201)
  const data = (await jsonOf(first)).data as {
    order: { id: string; publicReference: string }
    trackingToken: string
  }
  assert.equal(data.trackingToken.length, 48)

  const replay = await place(ctx)
  expectStatus(replay, 201)
  const replayData = (await jsonOf(replay)).data as {
    order: { id: string }
    trackingToken: string
  }
  assert.equal(replayData.order.id, data.order.id)
  assert.equal(replayData.trackingToken, data.trackingToken)
})

test("tracking requires the token and rejects a wrong one", async () => {
  const ctx = await setup()
  const created = (await jsonOf(await place(ctx, "guest-http-0002"))).data as {
    order: { id: string; publicReference: string }
    trackingToken: string
  }

  const tracked = await storefrontTrackRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/storefront/orders/" + created.order.publicReference,
      ),
      headers: { "x-order-token": created.trackingToken },
    }),
    { params: Promise.resolve({ reference: created.order.publicReference }) },
  )
  expectStatus(tracked, 200)
  const view = (await jsonOf(tracked)).data as {
    timeline: Array<{ key: string; done: boolean }>
    tableLabel: string
  }
  assert.equal(view.timeline[0]?.key, "placed")
  assert.equal(view.tableLabel, "Table 9")

  const wrong = await storefrontTrackRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/storefront/orders/" + created.order.publicReference,
      ),
      headers: { "x-order-token": "nope" },
    }),
    { params: Promise.resolve({ reference: created.order.publicReference }) },
  )
  expectStatus(wrong, 404)
})

test("guest calls the waiter and staff acknowledge and resolve", async () => {
  const ctx = await setup()
  const created = (await jsonOf(await place(ctx, "guest-http-0003"))).data as {
    order: { id: string; publicReference: string }
    trackingToken: string
  }

  const call = await storefrontCallRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/storefront/orders/" + created.order.publicReference + "/service-requests",
      ),
      method: "POST",
      headers: { "x-order-token": created.trackingToken },
      body: { type: "water", note: "Two glasses" },
    }),
    { params: Promise.resolve({ reference: created.order.publicReference }) },
  )
  expectStatus(call, 201)

  const queue = await waiterRequestsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/waiter/service-requests"), cookie: ctx.waiter }),
  )
  expectStatus(queue, 200)
  const page = (await jsonOf(queue)).data as {
    items: Array<{ id: string; status: string; tableLabel: string }>
  }
  assert.equal(page.items.length, 1)
  assert.equal(page.items[0]?.tableLabel, "Table 9")
  const requestId = page.items[0]?.id ?? ""

  const ack = await acknowledgeRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/service-requests/" + requestId + "/acknowledge"),
      method: "POST",
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ requestId }) },
  )
  expectStatus(ack, 200)
  assert.equal(((await jsonOf(ack)).data as { status: string }).status, "acknowledged")

  const resolved = await resolveRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/service-requests/" + requestId + "/resolve"),
      method: "POST",
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ requestId }) },
  )
  expectStatus(resolved, 200)
  assert.equal(((await jsonOf(resolved)).data as { status: string }).status, "resolved")

  const again = await resolveRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/service-requests/" + requestId + "/resolve"),
      method: "POST",
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ requestId }) },
  )
  expectStatus(again, 409)
  assert.equal((await errorOf(again)).code, "STATE_CONFLICT")
})

test("guest service calls are rate limited", async () => {
  const ctx = await setup()
  const created = (await jsonOf(await place(ctx, "guest-http-rate"))).data as {
    order: { publicReference: string }
    trackingToken: string
  }

  const params = {
    params: Promise.resolve({ reference: created.order.publicReference }),
  }
  const body = { type: "water" as const }

  for (let i = 0; i < 10; i += 1) {
    const allowed = await storefrontCallRoute(
      apiRequest({
        url: url(
          ctx.tenant.slug,
          "/api/v1/storefront/orders/" + created.order.publicReference + "/service-requests",
        ),
        method: "POST",
        headers: { "x-order-token": created.trackingToken },
        body,
      }),
      params,
    )
    expectStatus(allowed, 201)
  }

  const limited = await storefrontCallRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/storefront/orders/" + created.order.publicReference + "/service-requests",
      ),
      method: "POST",
      headers: { "x-order-token": created.trackingToken },
      body,
    }),
    params,
  )
  expectStatus(limited, 429)
  assert.equal((await errorOf(limited)).code, "RATE_LIMITED")
})

test("service request endpoints are staff-only", async () => {
  const ctx = await setup()
  const response = await waiterRequestsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/waiter/service-requests") }),
  )
  expectStatus(response, 401)
})