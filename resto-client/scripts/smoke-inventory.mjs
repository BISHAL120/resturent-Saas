#!/usr/bin/env node
// Smoke test for Inventory, Recipes, Suppliers, Purchase Orders.
// Exercises: ingredient CRUD, stock movement append-only, recipe create/replace,
// supplier CRUD, PO create + status transitions.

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
  const item = await prisma.menuItem.findFirst({ where: { isSoldOut: false, visibility: "visible" } })
  if (!item) throw new Error("Need a menu item")
  log("setup", true, `branch=${branch.id} item=${item.id}`)

  // 1. Create ingredient
  const sku = `SMK-${Date.now()}`
  const ing = await call("POST", "/api/ingredients", {
    branchId: branch.id,
    sku,
    name: "Smoke Tomato",
    category: "produce",
    baseUnit: "kg",
    reorderLevel: 5,
    reorderQty: 20,
  })
  const ingredient = assertOk("POST /api/ingredients", ing, 201)
  if (!ingredient) { await prisma.$disconnect(); process.exit(1) }

  // 2. Duplicate SKU → 409
  const dup = await call("POST", "/api/ingredients", {
    branchId: branch.id,
    sku,
    name: "dup",
    baseUnit: "kg",
  })
  assertStatus("POST duplicate SKU → 409", dup, 409)

  // 3. List ingredients
  const list = await call("GET", `/api/ingredients?branchId=${branch.id}`)
  const listData = assertOk("GET /api/ingredients", list, 200)
  const listValid = listData?.some((x) => x.id === ingredient.id)
  log("list ingredients contains new", Boolean(listValid), `count=${listData?.length}`)

  // 4. Get ingredient by id
  const get = await call("GET", `/api/ingredients/${ingredient.id}`)
  assertOk("GET /api/ingredients/{id}", get, 200)

  // 5. PATCH ingredient (raise reorder level)
  const pa = await call("PATCH", `/api/ingredients/${ingredient.id}`, { reorderLevel: 10 })
  const paData = assertOk("PATCH /api/ingredients/{id}", pa, 200)
  const paValid = paData?.reorderLevel === 10
  log("PATCH reorderLevel", Boolean(paValid), `reorderLevel=${paData?.reorderLevel}`)

  // 6. Stock movement — opening balance +10
  const sm1 = await call("POST", `/api/ingredients/${ingredient.id}/movements`, {
    type: "opening",
    quantity: 10,
    reason: "initial stock",
  })
  const sm1Data = assertOk("POST /api/ingredients/{id}/movements (opening +10)", sm1, 201)
  const balance1Valid = sm1Data && sm1.json?.balance === 10
  log("balance after opening = 10", Boolean(balance1Valid), `balance=${sm1.json?.balance}`)

  // 7. Receive +5 → balance 15
  const sm2 = await call("POST", `/api/ingredients/${ingredient.id}/movements`, {
    type: "receive",
    quantity: 5,
    unitCost: 2.50,
    reference: "smoke-po-1",
    reason: "PO received",
  })
  const sm2Data = assertOk("POST movement (receive +5)", sm2, 201)
  const balance2Valid = sm2Data && sm2.json?.balance === 15
  log("balance after receive = 15", Boolean(balance2Valid), `balance=${sm2.json?.balance}`)

  // 8. Waste -2 → balance 13
  const sm3 = await call("POST", `/api/ingredients/${ingredient.id}/movements`, {
    type: "waste",
    quantity: -2,
    reason: "spoilage",
  })
  const sm3Data = assertOk("POST movement (waste -2)", sm3, 201)
  const balance3Valid = sm3Data && sm3.json?.balance === 13
  log("balance after waste = 13", Boolean(balance3Valid), `balance=${sm3.json?.balance}`)

  // 9. List movements
  const ml = await call("GET", `/api/ingredients/${ingredient.id}/movements`)
  const mlData = assertOk("GET /api/ingredients/{id}/movements", ml, 200)
  const mlValid = mlData?.items?.length === 3 && mlData?.balance === 13
  log("movements list + balance = 13", Boolean(mlValid), `count=${mlData?.items?.length} balance=${mlData?.balance}`)

  // ───── SUPPLIERS ─────

  // 10. Create supplier
  const sup = await call("POST", "/api/suppliers", {
    name: `Smoke Supplier ${Date.now()}`,
    contactName: "Alice",
    phone: "+1-555-0100",
    email: `alice+${Date.now()}@smoke.test`,
    leadTimeDays: 2,
  })
  const supplier = assertOk("POST /api/suppliers", sup, 201)
  if (!supplier) { await prisma.$disconnect(); process.exit(1) }

  // 11. List suppliers
  const sl = await call("GET", "/api/suppliers")
  const slData = assertOk("GET /api/suppliers", sl, 200)
  const slValid = slData?.some((x) => x.id === supplier.id)
  log("supplier list contains new", Boolean(slValid), `count=${slData?.length}`)

  // 12. PATCH supplier
  const sp = await call("PATCH", `/api/suppliers/${supplier.id}`, { leadTimeDays: 3 })
  const spData = assertOk("PATCH /api/suppliers/{id}", sp, 200)
  const spValid = spData?.leadTimeDays === 3
  log("PATCH leadTimeDays", Boolean(spValid))

  // ───── PURCHASE ORDERS ─────

  // 13. Create PO with 2 lines
  const po = await call("POST", "/api/purchase-orders", {
    branchId: branch.id,
    supplierId: supplier.id,
    expectedAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    lines: [
      { ingredientId: ingredient.id, quantityOrdered: 20, unit: "kg", unitCost: 2.50 },
      { ingredientId: ingredient.id, quantityOrdered: 5, unit: "kg", unitCost: 3.00 },
    ],
  })
  const purchaseOrder = assertOk("POST /api/purchase-orders", po, 201)
  if (!purchaseOrder) { await prisma.$disconnect(); process.exit(1) }
  const poValid = purchaseOrder?.status === "draft" && purchaseOrder?.totalAmount === 65 && purchaseOrder?.lines?.length === 2
  log("PO has lines + total", Boolean(poValid), `status=${purchaseOrder?.status} total=${purchaseOrder?.totalAmount} lines=${purchaseOrder?.lines?.length}`)

  // 14. List POs
  const pl = await call("GET", `/api/purchase-orders?branchId=${branch.id}`)
  const plData = assertOk("GET /api/purchase-orders", pl, 200)
  const plValid = plData?.some((x) => x.id === purchaseOrder.id)
  log("PO list contains new", Boolean(plValid))

  // 15. PATCH PO → sent
  const ps = await call("PATCH", `/api/purchase-orders/${purchaseOrder.id}`, { status: "sent" })
  const psData = assertOk("PATCH PO status=sent", ps, 200)
  const psValid = psData?.status === "sent"
  log("PO status=sent", Boolean(psValid))

  // ───── RECIPES ─────

  // Clear any existing recipe for this menu item (so the test is repeatable)
  const existingRecipe = await prisma.recipe.findUnique({ where: { menuItemId: item.id } })
  if (existingRecipe) {
    await prisma.recipeIngredient.deleteMany({ where: { recipeId: existingRecipe.id } })
    await prisma.recipe.delete({ where: { id: existingRecipe.id } })
  }

  // 16. Create recipe for the menu item (needs 2 distinct ingredients because
  //     the (recipeId, ingredientId) unique constraint prevents duplicates)
  const ing2 = await call("POST", "/api/ingredients", {
    branchId: branch.id,
    sku: `SMK2-${Date.now()}`,
    name: "Smoke Cheese",
    baseUnit: "kg",
  })
  const ingredient2 = assertOk("POST /api/ingredients (second)", ing2, 201)
  if (!ingredient2) { await prisma.$disconnect(); process.exit(1) }

  const r = await call("POST", "/api/recipes", {
    menuItemId: item.id,
    yieldPortions: 1,
    prepLossPct: 5,
    ingredients: [
      { ingredientId: ingredient.id, quantity: 0.2, unit: "kg" },
      { ingredientId: ingredient2.id, quantity: 0.05, unit: "kg", prepLossPct: 10 },
    ],
  })
  const recipe = assertOk("POST /api/recipes", r, 201)
  if (!recipe) { await prisma.$disconnect(); process.exit(1) }
  const rValid = recipe?.ingredients?.length === 2
  log("recipe has 2 ingredient lines", Boolean(rValid), `lines=${recipe?.ingredients?.length}`)

  // 17. Duplicate recipe for same menu item → 409
  const rdup = await call("POST", "/api/recipes", {
    menuItemId: item.id,
    yieldPortions: 1,
    ingredients: [{ ingredientId: ingredient.id, quantity: 1, unit: "kg" }],
  })
  assertStatus("POST duplicate recipe → 409", rdup, 409)

  // 18. List recipes
  const rl = await call("GET", "/api/recipes")
  const rlData = assertOk("GET /api/recipes", rl, 200)
  const rlValid = rlData?.some((x) => x.id === recipe.id)
  log("recipes list contains new", Boolean(rlValid))

  // 19. PATCH recipe — replace ingredient lines
  const rp = await call("PATCH", `/api/recipes/${recipe.id}`, {
    yieldPortions: 2,
    ingredients: [
      { ingredientId: ingredient.id, quantity: 0.4, unit: "kg" },
      { ingredientId: ingredient2.id, quantity: 0.1, unit: "kg" },
    ],
  })
  const rpData = assertOk("PATCH /api/recipes/{id}", rp, 200)
  const rpValid = rpData?.yieldPortions === 2 && rpData?.ingredients?.length === 2
  log("PATCH recipe replaced lines", Boolean(rpValid), `yield=${rpData?.yieldPortions} lines=${rpData?.ingredients?.length}`)

  // Cleanup
  await prisma.recipe.delete({ where: { id: recipe.id } })
  await prisma.purchaseOrderLine.deleteMany({ where: { purchaseOrderId: purchaseOrder.id } })
  await prisma.purchaseOrder.delete({ where: { id: purchaseOrder.id } })
  await prisma.supplier.delete({ where: { id: supplier.id } })
  await prisma.stockMovement.deleteMany({ where: { ingredientId: { in: [ingredient.id, ingredient2.id] } } })
  await prisma.ingredient.delete({ where: { id: ingredient.id } })
  await prisma.ingredient.delete({ where: { id: ingredient2.id } })

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => { console.error(e); prisma.$disconnect(); process.exit(1) })