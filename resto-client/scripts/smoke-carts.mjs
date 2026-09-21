#!/usr/bin/env node
// Smoke test for the Carts module.
// Exercises: create cart → list → get with totals → add items (with modifiers) →
// list items → update qty → remove item → soft-close.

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

async function setup() {
  const branch = await prisma.branch.findFirst()
  if (!branch) throw new Error("Need a branch first")
  const visitor = await prisma.visitor.create({
    data: { anonymousId: `smoke-cart-${Date.now()}` },
  })
  // Find an item with at least one modifier group attached
  const img = await prisma.menuItem.findFirst({
    where: { isSoldOut: false, visibility: "visible" },
    include: { modifierGroups: { include: { modifierGroup: { include: { options: true } } } } },
  })
  if (!img) throw new Error("Need at least one menu item (run menu smoke first)")
  return { branch, visitor, item: img }
}

async function main() {
  const { branch, visitor, item } = await setup()
  log("setup", true, `branch=${branch.id} visitor=${visitor.id} item=${item.id}`)

  // 1. Create cart
  const c1 = await call("POST", "/api/carts", {
    visitorId: visitor.id,
    branchId: branch.id,
    orderingMode: "dine_in",
  })
  const cart = assertOk("POST /api/carts", c1, 201)
  if (!cart) { await prisma.$disconnect(); process.exit(1) }

  // 2. List carts (filter visitorId)
  const cList = await call("GET", `/api/carts?visitorId=${visitor.id}`)
  const listData = assertOk("GET /api/carts?visitorId", cList, 200)
  const listValid = listData?.items?.length >= 1
  log("GET /api/carts contains cart", Boolean(listValid), listData ? `items=${listData.items.length}` : "")

  // 3. Get cart (no items yet)
  const cGet = await call("GET", `/api/carts/${cart.id}`)
  const cGetData = assertOk("GET /api/carts/{cartId}", cGet, 200)
  const totals0Valid = cGetData?.totals?.itemCount === 0 && cGetData?.totals?.subtotalMinor === 0
  log("cart totals empty", Boolean(totals0Valid), cGetData?.totals ? JSON.stringify(cGetData.totals) : "")

  // 4. Add item WITHOUT modifiers
  const add = await call("POST", `/api/carts/${cart.id}/items`, {
    menuItemId: item.id,
    quantity: 2,
    notes: "no onions",
  })
  const cartItem1 = assertOk("POST /api/carts/{cartId}/items", add, 201)
  if (!cartItem1) { await prisma.$disconnect(); process.exit(1) }

  // 5. Add item WITH modifiers if available
  let modifierItem = null
  const opt = item.modifierGroups?.[0]?.modifierGroup?.options?.[0]
  if (opt) {
    const add2 = await call("POST", `/api/carts/${cart.id}/items`, {
      menuItemId: item.id,
      quantity: 1,
      modifiers: [{ modifierOptionId: opt.id, name: opt.name, priceDelta: opt.priceDelta }],
    })
    modifierItem = assertOk("POST /api/carts/{cartId}/items (with modifier)", add2, 201)
  } else {
    log("SKIP POST modifier (no options)", true)
  }

  // 6. List items in cart
  const items = await call("GET", `/api/carts/${cart.id}/items`)
  const itemsData = assertOk("GET /api/carts/{cartId}/items", items, 200)
  const itemsValid = itemsData?.length === (modifierItem ? 2 : 1)
  log("cart has expected items", Boolean(itemsValid), itemsData ? `length=${itemsData.length}` : "")

  // 7. Get cart with totals (should reflect prices)
  const cGet2 = await call("GET", `/api/carts/${cart.id}`)
  const cGet2Data = assertOk("GET /api/carts/{cartId} after add", cGet2, 200)
  // item 1: qty 2 @ basePrice, item 2: qty 1 @ basePrice  → subtotal = 3 * basePrice
  const expectedSubtotal = item.basePrice * 3
  const totalsValid = cGet2Data?.totals?.subtotalMinor === expectedSubtotal && cGet2Data?.totals?.itemCount === 3
  log("cart totals computed", Boolean(totalsValid), cGet2Data?.totals ? JSON.stringify(cGet2Data.totals) : "")

  // 8. Update qty
  const up = await call("PATCH", `/api/carts/${cart.id}/items/${cartItem1.id}`, {
    quantity: 5,
  })
  const upData = assertOk("PATCH /api/carts/{cartId}/items/{itemId}", up, 200)
  const upValid = upData?.quantity === 5
  log("PATCH quantity", Boolean(upValid), upData ? `qty=${upData.quantity}` : "")

  // 9. PATCH cart metadata
  const cp = await call("PATCH", `/api/carts/${cart.id}`, {
    orderingMode: "pickup",
  })
  const cpData = assertOk("PATCH /api/carts/{cartId}", cp, 200)
  const cpValid = cpData?.orderingMode === "pickup"
  log("PATCH cart orderingMode", Boolean(cpValid), cpData ? `mode=${cpData.orderingMode}` : "")

  // 10. DELETE item
  const del = await call("DELETE", `/api/carts/${cart.id}/items/${cartItem1.id}`)
  assertStatus("DELETE /api/carts/{cartId}/items/{itemId}", del, 204)

  // 11. Re-add then soft-close
  await call("DELETE", `/api/carts/${cart.id}`)
  const closed = await call("GET", `/api/carts/${cart.id}`)
  const closedData = assertOk("GET cart after soft-close", closed, 200)
  const closedValid = closedData?.status === "abandoned"
  log("DELETE /api/carts/{cartId} soft-closes", Boolean(closedValid), closedData ? `status=${closedData.status}` : "")

  // 12. Cannot add to closed cart
  const addClosed = await call("POST", `/api/carts/${cart.id}/items`, {
    menuItemId: item.id,
    quantity: 1,
  })
  assertStatus("POST add to closed cart → 409", addClosed, 409)

  // 13. Add a nonexistent menu item → 404
  const newCart = await call("POST", "/api/carts", {
    visitorId: visitor.id,
    branchId: branch.id,
  })
  const c2 = newCart.json?.data
  if (c2?.id) {
    const bad = await call("POST", `/api/carts/${c2.id}/items`, { menuItemId: "nonexistent" })
    assertStatus("POST add nonexistent item → 404", bad, 404)
    // Cleanup
    await prisma.cart.delete({ where: { id: c2.id } })
  }

  // Cleanup
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
  await prisma.cart.delete({ where: { id: cart.id } })
  await prisma.visitor.delete({ where: { id: visitor.id } })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })