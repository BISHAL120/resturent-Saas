#!/usr/bin/env node
// Smoke test for the Finance module.
// Exercises: sales summary, refunds, cash drawer open/close with variance,
// expenses.

import { PrismaClient } from "@prisma/client"

const BASE = process.env.BASE ?? "http://localhost:3500"
const prisma = new PrismaClient()

const log = (label, ok, extra) => console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  ${extra}` : ""}`)
async function call(method, path, body, headers = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json
  try { json = await res.json() } catch { json = null }
  return { status: res.status, json }
}
function assertOk(label, res, expect) {
  const ok = res.status === expect && res.json?.success === true
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 200)}`)
  return ok ? res.json.data : null
}
function assertStatus(label, res, expect) {
  const ok = res.status === expect
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 200)}`)
  return ok
}

async function main() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch")
  log("setup", true, `branch=${branch.id}`)

  // Ensure at least one captured payment exists for refund tests
  let pay = await prisma.payment.findFirst({ where: { status: "captured" } })
  if (!pay) {
    // Create an order with a captured payment
    const visitor = await prisma.visitor.create({ data: { anonymousId: `smoke-fin-${Date.now()}` } })
    const cart = await prisma.cart.create({ data: { visitorId: visitor.id, branchId: branch.id } })
    const item = await prisma.menuItem.findFirst({ where: { isSoldOut: false, visibility: "visible" } })
    await prisma.cartItem.create({
      data: { cartId: cart.id, menuItemId: item.id, name: item.name, quantity: 1, unitPrice: item.basePrice },
    })
    const sub = await call("POST", "/api/checkout/submit", {
      cartId: cart.id,
      idempotencyKey: `smoke-fin-${Date.now()}`,
    }, { "x-visitor-id": visitor.id })
    const order = sub.json?.data
    if (order?.id) {
      const p = await call("POST", `/api/orders/${order.id}/payments`, {
        method: "cash",
        amount: order.total,
        status: "captured",
      })
      if (p.status === 201) {
        pay = { id: p.json.data.id, orderId: order.id, amount: order.total }
      }
    }
    // Do NOT clean up — leave for other tests
  }

  // ───── EXPENSES ─────

  // 1. Create expense
  const e = await call("POST", "/api/finance/expenses", {
    branchId: branch.id,
    category: "utilities",
    vendor: "Smoke Power Co",
    description: "Electricity bill",
    amount: 12500,
    currency: "USD",
  })
  const expense = assertOk("POST /api/finance/expenses", e, 201)
  if (!expense) { await prisma.$disconnect(); process.exit(1) }
  const expenseValid = expense?.status === "pending"
  log("expense starts pending", Boolean(expenseValid))

  // 2. List expenses
  const el = await call("GET", `/api/finance/expenses?branchId=${branch.id}`)
  const elData = assertOk("GET /api/finance/expenses", el, 200)
  const elValid = elData?.items?.some((x) => x.id === expense.id)
  log("expense list contains new", Boolean(elValid), `count=${elData?.items?.length}`)

  // ───── CASH DRAWER ─────

  // 3. Close any open drawer first
  const existing = await prisma.cashDrawer.findFirst({ where: { branchId: branch.id, status: "open" } })
  if (existing) {
    await prisma.cashDrawer.update({ where: { id: existing.id }, data: { status: "closed", closedAt: new Date() } })
  }

  // 4. Open drawer
  const d = await call("POST", "/api/finance/cash-drawers", {
    branchId: branch.id,
    staffId: "smoke-staff-1",
    openingFloat: 10000, // $100
  })
  const drawer = assertOk("POST /api/finance/cash-drawers", d, 201)
  if (!drawer) { await prisma.$disconnect(); process.exit(1) }

  // 5. Cannot open a second one
  const d2 = await call("POST", "/api/finance/cash-drawers", {
    branchId: branch.id,
    openingFloat: 10000,
  })
  assertStatus("POST second drawer → 409", d2, 409)

  // 6. List drawers
  const dl = await call("GET", `/api/finance/cash-drawers?branchId=${branch.id}`)
  assertOk("GET /api/finance/cash-drawers", dl, 200)

  // 7. Close drawer (variance = actual - expected)
  const dc = await call("POST", `/api/finance/cash-drawers/${drawer.id}/close`, {
    actualTotal: 10000,
    varianceReason: "test",
  })
  const dcData = assertOk("POST close drawer", dc, 200)
  const dcValid = dcData?.status === "closed" && dcData?.variance === 0 && dcData?.expectedTotal === 10000
  log("close drawer, variance=0", Boolean(dcValid), `variance=${dcData?.variance} expected=${dcData?.expectedTotal}`)

  // 8. Cannot close again
  const dc2 = await call("POST", `/api/finance/cash-drawers/${drawer.id}/close`, {
    actualTotal: 10000,
  })
  assertStatus("close closed drawer → 409", dc2, 409)

  // ───── SALES ─────

  // 9. Sales summary
  const s = await call("GET", `/api/finance/sales?branchId=${branch.id}`)
  const sData = assertOk("GET /api/finance/sales", s, 200)
  const sValid = sData?.branchId === branch.id && typeof sData?.orders?.count === "number"
  log("sales summary shape", Boolean(sValid), `orders=${sData?.orders?.count} gross=${sData?.orders?.grossMinor}`)

  // ───── REFUNDS ─────

  // 10. Need a captured payment to refund against
  if (pay) {
    // 11. Issue refund
    const r = await call("POST", "/api/finance/refunds", {
      paymentId: pay.id,
      orderId: pay.orderId,
      amount: Math.min(pay.amount, 100),
      reason: "smoke test refund",
    })
    const refund = assertOk("POST /api/finance/refunds", r, 201)
    if (!refund) { await prisma.$disconnect(); process.exit(1) }
    const rValid = refund?.status === "processed"
    log("refund processed", Boolean(rValid), `status=${refund?.status}`)

    // 12. List refunds
    const rl = await call("GET", `/api/finance/refunds?orderId=${pay.orderId}`)
    const rlData = assertOk("GET /api/finance/refunds", rl, 200)
    const rlValid = rlData?.items?.some((x) => x.id === refund.id)
    log("refund list contains new", Boolean(rlValid))

    // 13. Cannot refund more than captured amount
    const over = await call("POST", "/api/finance/refunds", {
      paymentId: pay.id,
      orderId: pay.orderId,
      amount: pay.amount * 10,
      reason: "smoke",
    })
    assertStatus("over-refund → 409", over, 409)

    // Cleanup
    await prisma.refund.delete({ where: { id: refund.id } })
  } else {
    log("SKIP refund tests (no captured payment)", true)
  }

  // Cleanup
  await prisma.expense.delete({ where: { id: expense.id } })
  await prisma.cashDrawer.delete({ where: { id: drawer.id } })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })