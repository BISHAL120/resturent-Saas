import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { addCategory, addItem } from "../../modules/catalog"
import { addTable, seatTable } from "../../modules/floor"
import {
  acceptOrder,
  createWaiterOrder,
  readyKitchenItem,
  requireOrder,
  serveItem,
  startKitchenItem,
} from "../../modules/orders"
import {
  capturePayment,
  getOrderPayments,
  refundPayment,
} from "../../modules/payments"

function ctxOf(
  tenant: { organizationId: string; slug: string; userId: string },
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">,
): ApiContext {
  return {
    tenant: {
      id: tenant.organizationId,
      slug: tenant.slug,
      name: "Acme Bistro",
      status: "active",
      primaryColor: null,
      subscription: null,
    },
    user: { id: tenant.userId, email: "owner@test.local", name: "Owner" },
    member: { id: "mem_test", role: "owner", roles },
  }
}

let keySeq = 0

async function setupOrder() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })
  const admin = ctxOf(tenant, ["Admin"])
  const waiter = ctxOf(tenant, ["Waiter"])
  const manager = ctxOf(tenant, ["Manager"])
  const kitchen = ctxOf(tenant, ["Kitchen"])

  const table = await addTable(admin, { label: "T1", seats: 4 }, "req_t")
  const seated = await seatTable(admin, table.id, 2, "req_s")
  const category = await addCategory(admin, { name: "Mains" }, "req_c")
  const item = await addItem(
    admin,
    { categoryId: category.id, name: "Steak", priceMinor: 1000, station: "Grill" },
    "req_i",
  )

  keySeq += 1
  const order = await createWaiterOrder(
    waiter,
    {
      tableSessionId: seated.session?.id ?? "",
      items: [{ menuItemId: item.id, quantity: 2 }],
    },
    "pay-idem-" + keySeq,
    "req_o",
  )

  return { tenant, admin, waiter, manager, kitchen, order }
}

async function serveOrder(ctx: {
  waiter: ApiContext
  manager: ApiContext
  kitchen: ApiContext
  order: { id: string; items: Array<{ id: string }> }
}) {
  const itemId = ctx.order.items[0]?.id ?? ""
  await acceptOrder(ctx.manager, ctx.order.id, "req_a")
  await startKitchenItem(ctx.kitchen, itemId, "req_st")
  await readyKitchenItem(ctx.kitchen, itemId, "req_r")
  await serveItem(ctx.waiter, ctx.order.id, itemId, "req_sv")
}

beforeEach(async () => {
  await resetDatabase()
})

test("partial and full captures update the order payment status", async () => {
  const s = await setupOrder()

  const first = await capturePayment(
    s.waiter,
    s.order.id,
    { method: "card", amountMinor: 500 },
    "pay-key-0001",
    "req_p1",
  )
  assert.equal(first.balance.balanceMinor, 1500)
  assert.equal(first.balance.paidMinor, 500)
  assert.equal((await requireOrder(s.tenant.organizationId, s.order.id)).paymentStatus, "partial")

  const second = await capturePayment(
    s.waiter,
    s.order.id,
    { method: "cash", amountMinor: 1500 },
    "pay-key-0002",
    "req_p2",
  )
  assert.equal(second.balance.balanceMinor, 0)
  assert.equal((await requireOrder(s.tenant.organizationId, s.order.id)).paymentStatus, "paid")

  await assert.rejects(
    () =>
      capturePayment(
        s.waiter,
        s.order.id,
        { method: "cash", amountMinor: 1 },
        "pay-key-0003",
        "req_p3",
      ),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )
})

test("overpayment is rejected before any write", async () => {
  const s = await setupOrder()
  await assert.rejects(
    () =>
      capturePayment(
        s.waiter,
        s.order.id,
        { method: "card", amountMinor: 5000 },
        "pay-key-0004",
        "req_p4",
      ),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )
  const count = await prisma.payment.count()
  assert.equal(count, 0)
})

test("a fully paid served order completes", async () => {
  const s = await setupOrder()
  await serveOrder(s)

  await capturePayment(
    s.waiter,
    s.order.id,
    { method: "card", amountMinor: 2000 },
    "pay-key-0005",
    "req_p5",
  )

  const order = await requireOrder(s.tenant.organizationId, s.order.id)
  assert.equal(order.status, "completed")
  assert.ok(order.completedAt)
})

test("refunds reduce the balance and respect the refundable cap", async () => {
  const s = await setupOrder()
  const capture = await capturePayment(
    s.waiter,
    s.order.id,
    { method: "card", amountMinor: 2000 },
    "pay-key-0006",
    "req_p6",
  )

  const refund = await refundPayment(
    s.admin,
    capture.payment.id,
    { amountMinor: 500, reason: "Cold food" },
    "req_r1",
  )
  assert.equal(refund.balance.refundedMinor, 500)
  assert.equal(refund.balance.balanceMinor, 500)
  assert.equal((await requireOrder(s.tenant.organizationId, s.order.id)).paymentStatus, "partial")

  await assert.rejects(
    () =>
      refundPayment(
        s.admin,
        capture.payment.id,
        { amountMinor: 1600, reason: "Too much" },
        "req_r2",
      ),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )

  const full = await refundPayment(
    s.admin,
    capture.payment.id,
    { amountMinor: 1500, reason: "Full refund" },
    "req_r3",
  )
  assert.equal(full.balance.balanceMinor, 2000)
  assert.equal((await requireOrder(s.tenant.organizationId, s.order.id)).paymentStatus, "refunded")
})

test("payments are tenant scoped", async () => {
  const s = await setupOrder()
  const other = await createSignedInTenant({ slug: "payments-b" })
  const ctxB = ctxOf(other, ["Admin"])

  await assert.rejects(
    () => getOrderPayments(ctxB, s.order.id),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
})
