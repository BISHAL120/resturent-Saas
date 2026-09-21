#!/usr/bin/env node
// Smoke test for the Checkout & Orders module.
// Exercises: price preview → submit (idempotent) → get → transitions →
// list items → payments → order list filter.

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

async function setupCart() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch")
  const visitor = await prisma.visitor.create({ data: { anonymousId: `smoke-ord-${Date.now()}` } })
  const item = await prisma.menuItem.findFirst({ where: { isSoldOut: false, visibility: "visible" } })
  if (!item) throw new Error("Need a menu item")
  const cart = await prisma.cart.create({
    data: { visitorId: visitor.id, branchId: branch.id },
  })
  await prisma.cartItem.create({
    data: {
      cartId: cart.id,
      menuItemId: item.id,
      name: item.name,
      quantity: 2,
      unitPrice: item.basePrice,
    },
  })
  return { branch, visitor, cart, item }
}

async function main() {
  const { cart, visitor, item } = await setupCart()
  log("setup", true, `cart=${cart.id} visitor=${visitor.id} item=${item.id} basePrice=${item.basePrice}`)

  // 1. Price preview
  const p = await call("POST", "/api/checkout/price", { cartId: cart.id })
  const priced = assertOk("POST /api/checkout/price", p, 200)
  if (!priced) { await prisma.$disconnect(); process.exit(1) }
  const expectedSubtotal = item.basePrice * 2
  const pricingValid = priced.pricing.subtotalMinor === expectedSubtotal && priced.pricing.taxTotalMinor > 0 && priced.pricing.serviceChargeTotalMinor > 0 && priced.pricing.grandTotalMinor > expectedSubtotal
  log("pricing math correct", Boolean(pricingValid), `subtotal=${priced.pricing.subtotalMinor} tax=${priced.pricing.taxTotalMinor} svc=${priced.pricing.serviceChargeTotalMinor} grand=${priced.pricing.grandTotalMinor}`)

  // 2. Submit (with idempotency key)
  const idempKey = `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const s = await call("POST", "/api/checkout/submit", {
    cartId: cart.id,
    idempotencyKey: idempKey,
    tableLabel: "T1",
    guestCount: 2,
    notes: "smoke test",
  }, { "x-visitor-id": visitor.id })
  const order = assertOk("POST /api/checkout/submit", s, 201)
  if (!order) { await prisma.$disconnect(); process.exit(1) }
  const orderValid = order.status === "submitted" && order.total === priced.pricing.grandTotalMinor && order.items.length === 1
  log("order has items + totals", Boolean(orderValid), `status=${order.status} total=${order.total} items=${order.items?.length}`)

  // 3. Idempotent resubmit returns same order
  const s2 = await call("POST", "/api/checkout/submit", {
    cartId: cart.id,
    idempotencyKey: idempKey,
  }, { "x-visitor-id": visitor.id })
  const order2 = assertOk("POST /api/checkout/submit (idempotent)", s2, 200)
  const idempValid = order2?.id === order.id
  log("idempotency returns same order", Boolean(idempValid), `first=${order.id} second=${order2?.id}`)

  // 4. Get order by id
  const g = await call("GET", `/api/orders/${order.id}`)
  const fresh = assertOk("GET /api/orders/{orderId}", g, 200)
  const freshValid = fresh?.id === order.id && fresh?.transitions?.length === 1 && fresh?.items?.length === 1
  log("GET order has transitions + items", Boolean(freshValid), `transitions=${fresh?.transitions?.length}`)

  // 5. List orders
  const l = await call("GET", `/api/orders?branchId=${order.branchId}`)
  const listData = assertOk("GET /api/orders", l, 200)
  const listValid = listData?.items?.some((o) => o.id === order.id)
  log("GET /api/orders contains order", Boolean(listValid), `count=${listData?.items?.length}`)

  // 6. List order items
  const items = await call("GET", `/api/orders/${order.id}/items`)
  const itemsData = assertOk("GET /api/orders/{orderId}/items", items, 200)
  const itemsValid = itemsData?.length === 1
  log("GET /api/orders/{orderId}/items", Boolean(itemsValid), `length=${itemsData?.length}`)

  // 7. Transition: submitted → accepted
  const t1 = await call("POST", `/api/orders/${order.id}/transitions`, {
    toStatus: "accepted",
    actorType: "staff",
    reason: "smoke accept",
  })
  assertOk("POST transition accepted", t1, 200)

  // 8. Illegal transition: accepted → ready (must skip preparing) → expect fail
  const tBad = await call("POST", `/api/orders/${order.id}/transitions`, {
    toStatus: "ready",
    actorType: "staff",
  })
  assertStatus("POST illegal transition → 500", tBad, 500)

  // 9. accepted → preparing
  const t2 = await call("POST", `/api/orders/${order.id}/transitions`, { toStatus: "preparing" })
  assertOk("POST transition preparing", t2, 200)

  // 10. preparing → ready
  const t3 = await call("POST", `/api/orders/${order.id}/transitions`, { toStatus: "ready" })
  assertOk("POST transition ready", t3, 200)

  // 11. ready → served
  const t4 = await call("POST", `/api/orders/${order.id}/transitions`, { toStatus: "served" })
  assertOk("POST transition served", t4, 200)

  // 12. served → completed
  const t5 = await call("POST", `/api/orders/${order.id}/transitions`, { toStatus: "completed" })
  const t5Data = assertOk("POST transition completed", t5, 200)
  const t5Valid = t5Data?.completedAt !== null
  log("completed timestamp set", Boolean(t5Valid), `completedAt=${t5Data?.completedAt}`)

  // 13. List transitions
  const tr = await call("GET", `/api/orders/${order.id}/transitions`)
  const trData = assertOk("GET /api/orders/{orderId}/transitions", tr, 200)
  // null → submitted → accepted → preparing → ready → served → completed = 6
  const trValid = trData?.length === 6
  log("transition count = 6", Boolean(trValid), `count=${trData?.length}`)

  // 14. Capture full payment
  const pay = await call("POST", `/api/orders/${order.id}/payments`, {
    method: "cash",
    amount: order.total,
    status: "captured",
  })
  const payData = assertOk("POST /api/orders/{orderId}/payments", pay, 201)
  const payValid = payData?.status === "captured"
  log("payment recorded", Boolean(payValid), `status=${payData?.status}`)

  // 15. Order paymentStatus is now paid
  const g2 = await call("GET", `/api/orders/${order.id}`)
  const g2Data = assertOk("GET /api/orders/{orderId} after payment", g2, 200)
  const paidValid = g2Data?.paymentStatus === "paid"
  log("order paymentStatus flipped to paid", Boolean(paidValid), `paymentStatus=${g2Data?.paymentStatus}`)

  // 16. List payments
  const pays = await call("GET", `/api/orders/${order.id}/payments`)
  const paysData = assertOk("GET /api/orders/{orderId}/payments", pays, 200)
  const paysValid = paysData?.length === 1
  log("payment list contains payment", Boolean(paysValid), `count=${paysData?.length}`)

  // 17. Payment idempotency
  const payIdemp = await call("POST", `/api/orders/${order.id}/payments`, {
    method: "cash",
    amount: 1,
    idempotencyKey: "smoke-pay-idem-1",
  })
  const payIdempData = assertOk("POST /api/orders/{orderId}/payments (first)", payIdemp, 201)
  const payIdemp2 = await call("POST", `/api/orders/${order.id}/payments`, {
    method: "cash",
    amount: 1,
    idempotencyKey: "smoke-pay-idem-1",
  })
  const payIdemp2Data = assertOk("POST /api/orders/{orderId}/payments (idem retry)", payIdemp2, 201)
  const idemValid = payIdempData?.id === payIdemp2Data?.id
  log("payment idempotency works", Boolean(idemValid), `first=${payIdempData?.id} second=${payIdemp2Data?.id}`)

  // 18. Price preview of a different cart (none → 404)
  const noCart = await call("POST", "/api/checkout/price", { cartId: "nonexistent" })
  assertStatus("POST /api/checkout/price missing cart", noCart, 404)

  // Cleanup
  await prisma.payment.deleteMany({ where: { orderId: order.id } })
  await prisma.orderItemModifier.deleteMany({ where: { orderItem: { orderId: order.id } } })
  await prisma.orderItem.deleteMany({ where: { orderId: order.id } })
  await prisma.orderTransition.deleteMany({ where: { orderId: order.id } })
  await prisma.order.delete({ where: { id: order.id } })
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
  await prisma.cart.delete({ where: { id: cart.id } })
  await prisma.visitor.delete({ where: { id: visitor.id } })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })