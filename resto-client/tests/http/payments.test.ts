import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { POST as createTableRoute } from "../../app/api/v1/admin/tables/route"
import { POST as createCategoryRoute } from "../../app/api/v1/admin/menu/categories/route"
import { POST as createItemRoute } from "../../app/api/v1/admin/menu/items/route"
import { POST as seatRoute } from "../../app/api/v1/waiter/tables/[tableId]/seat/route"
import { POST as createOrderRoute } from "../../app/api/v1/waiter/orders/route"
import { GET as orderPaymentsRoute, POST as captureRoute } from "../../app/api/v1/waiter/orders/[orderId]/payments/route"
import { GET as managerPaymentsRoute } from "../../app/api/v1/manager/payments/route"
import { GET as adminPaymentsRoute } from "../../app/api/v1/admin/payments/route"
import { POST as refundRoute } from "../../app/api/v1/admin/payments/[paymentId]/refund/route"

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
    email: roles.join("-").toLowerCase() + "-pay-" + tenant.slug + "@test.local",
  })
  await addMember(tenant.organizationId, user.id, roles)
  return signInCookie(user.id)
}

async function setupOrder(totalQuantity = 2) {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })
  const waiter = await staffCookie(tenant, ["Waiter"])
  const manager = await staffCookie(tenant, ["Manager"])

  const tableResponse = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: tenant.cookie,
      body: { label: "Pay Table", seats: 4 },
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
      body: { categoryId, name: "Steak", priceMinor: 1000, station: "Grill" },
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
  const sessionId = (
    (await jsonOf(seatResponse)).data as { session: { id: string } }
  ).session.id

  const orderResponse = await createOrderRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/orders"),
      method: "POST",
      cookie: waiter,
      headers: { "idempotency-key": "pay-http-0001" },
      body: {
        tableSessionId: sessionId,
        items: [{ menuItemId: itemId, quantity: totalQuantity }],
      },
    }),
  )
  expectStatus(orderResponse, 201)
  const orderId = ((await jsonOf(orderResponse)).data as { id: string }).id

  return { tenant, waiter, manager, orderId }
}

function capture(
  ctx: Awaited<ReturnType<typeof setupOrder>>,
  amountMinor: number,
  key = "pay-http-key-1",
) {
  return captureRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders/" + ctx.orderId + "/payments"),
      method: "POST",
      cookie: ctx.waiter,
      headers: { "idempotency-key": key },
      body: { method: "card", amountMinor },
    }),
    { params: Promise.resolve({ orderId: ctx.orderId }) },
  )
}

beforeEach(async () => {
  await resetDatabase()
})

test("capture is idempotent and rejects missing keys and overpayment", async () => {
  const ctx = await setupOrder()

  const missingKey = await captureRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders/" + ctx.orderId + "/payments"),
      method: "POST",
      cookie: ctx.waiter,
      body: { method: "cash", amountMinor: 500 },
    }),
    { params: Promise.resolve({ orderId: ctx.orderId }) },
  )
  expectStatus(missingKey, 400)

  const first = await capture(ctx, 500, "pay-http-key-a")
  expectStatus(first, 201)
  const firstData = (await jsonOf(first)).data as {
    payment: { id: string }
    balance: { balanceMinor: number }
  }
  assert.equal(firstData.balance.balanceMinor, 1500)

  const replay = await capture(ctx, 500, "pay-http-key-a")
  expectStatus(replay, 201)
  assert.equal(
    ((await jsonOf(replay)).data as { payment: { id: string } }).payment.id,
    firstData.payment.id,
  )

  const overpay = await capture(ctx, 5000, "pay-http-key-b")
  expectStatus(overpay, 400)
  assert.equal((await errorOf(overpay)).code, "VALIDATION_ERROR")
})

test("order payments and payment lists are role scoped", async () => {
  const ctx = await setupOrder()
  await capture(ctx, 700, "pay-http-key-c")

  const payments = await orderPaymentsRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/waiter/orders/" + ctx.orderId + "/payments"),
      cookie: ctx.waiter,
    }),
    { params: Promise.resolve({ orderId: ctx.orderId }) },
  )
  expectStatus(payments, 200)
  const data = (await jsonOf(payments)).data as {
    paidMinor: number
    balanceMinor: number
    payments: unknown[]
  }
  assert.equal(data.paidMinor, 700)
  assert.equal(data.balanceMinor, 1300)
  assert.equal(data.payments.length, 1)

  const managerList = await managerPaymentsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/manager/payments"), cookie: ctx.manager }),
  )
  expectStatus(managerList, 200)

  const waiterAdminList = await adminPaymentsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/payments"), cookie: ctx.waiter }),
  )
  expectStatus(waiterAdminList, 403)

  const adminList = await adminPaymentsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/payments"), cookie: ctx.tenant.cookie }),
  )
  expectStatus(adminList, 200)
})

test("refunds are admin-only and respect the refundable cap", async () => {
  const ctx = await setupOrder()
  const captureResponse = await capture(ctx, 2000, "pay-http-key-d")
  const paymentId = ((await jsonOf(captureResponse)).data as { payment: { id: string } })
    .payment.id

  const waiterRefund = await refundRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/payments/" + paymentId + "/refund"),
      method: "POST",
      cookie: ctx.waiter,
      body: { amountMinor: 100, reason: "test" },
    }),
    { params: Promise.resolve({ paymentId }) },
  )
  expectStatus(waiterRefund, 403)

  const refund = await refundRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/payments/" + paymentId + "/refund"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { amountMinor: 500, reason: "Cold food" },
    }),
    { params: Promise.resolve({ paymentId }) },
  )
  expectStatus(refund, 200)
  const refundData = (await jsonOf(refund)).data as {
    balance: { refundedMinor: number; balanceMinor: number }
  }
  assert.equal(refundData.balance.refundedMinor, 500)
  assert.equal(refundData.balance.balanceMinor, 500)

  const tooMuch = await refundRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/payments/" + paymentId + "/refund"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { amountMinor: 1600, reason: "Too much" },
    }),
    { params: Promise.resolve({ paymentId }) },
  )
  expectStatus(tooMuch, 400)
})

test("cross-tenant payment reads return 404", async () => {
  const a = await setupOrder()
  const b = await setupOrder()

  const response = await orderPaymentsRoute(
    apiRequest({
      url: url(b.tenant.slug, "/api/v1/waiter/orders/" + a.orderId + "/payments"),
      cookie: b.waiter,
    }),
    { params: Promise.resolve({ orderId: a.orderId }) },
  )
  expectStatus(response, 404)
})
