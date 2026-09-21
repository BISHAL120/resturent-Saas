#!/usr/bin/env node
// Smoke test for the Menu Catalog module.
// Exercises allergens → menus → categories → items → prices →
// availability → modifier-groups → modifier-options → item ↔ modifier-group ↔ allergen links.
// Prints a pass/fail line per step.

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
  return ok && res.json.data
}

function assertStatus(label, res, expect) {
  const ok = res.status === expect
  log(label, ok, ok ? "" : `status=${res.status} expect=${expect} body=${JSON.stringify(res.json).slice(0, 200)}`)
  return ok
}

async function findOrCreateBranch() {
  const b = await prisma.branch.findFirst()
  if (b) return b
  const org = await prisma.organization.findFirst()
  if (!org) throw new Error("No organization/branch in DB. Run a previous seed first.")
  return prisma.branch.create({
    data: {
      organizationId: org.id,
      name: "Smoke Branch",
      slug: `smoke-${Date.now()}`,
      currency: "USD",
      taxRateBps: 800,
      serviceChargeBps: 1000,
    },
  })
}

async function main() {
  const branch = await findOrCreateBranch()
  log("setup: branch available", true, branch.id)

  // 1. Allergens — POST creates a new allergen
  const aRes = await call("POST", "/api/menu/allergens", {
    code: `smk${Date.now() % 1000}`,
    name: "Smoke Test Allergen",
    severity: "warning",
  })
  const allergen = assertOk("POST /api/menu/allergens", aRes, 201)
  if (!allergonCheck()) {}
  function allergonCheck() { return Boolean(allergen?.id) }

  // 2. Allergens — GET lists
  const aList = await call("GET", "/api/menu/allergens")
  assertOk("GET /api/menu/allergens", aList, 200)

  // 3. Duplicate allergen → 409
  const dup = await call("POST", "/api/menu/allergens", {
    code: allergen.code,
    name: "dup",
    severity: "info",
  })
  assertStatus("POST /api/menu/allergens (duplicate)", dup, 409)

  // 4. Menus — POST
  const menuName = `Smoke Menu ${Date.now()}`
  const mRes = await call("POST", `/api/branches/${branch.id}/menus`, {
    name: menuName,
    slug: `smoke-menu-${Date.now()}`,
    visibility: "visible",
  })
  const menu = assertOk(`POST /api/branches/{branchId}/menus`, mRes, 201)
  if (!menu) { await prisma.$disconnect(); process.exit(1) }

  // 5. Menus — GET
  const mList = await call("GET", `/api/branches/${branch.id}/menus`)
  assertOk("GET /api/branches/{branchId}/menus", mList, 200)

  // 6. Categories — POST under menu
  const cRes = await call("POST", `/api/menus/${menu.id}/categories`, {
    name: "Smoke Category",
    slug: `smoke-cat-${Date.now()}`,
    position: 0,
    visibility: "visible",
  })
  const cat = assertOk("POST /api/menus/{menuId}/categories", cRes, 201)
  if (!cat) { await prisma.$disconnect(); process.exit(1) }

  // 7. Categories — GET
  const cList = await call("GET", `/api/menus/${menu.id}/categories`)
  assertOk("GET /api/menus/{menuId}/categories", cList, 200)

  // 8. Categories — PATCH
  const cPatch = await call("PATCH", `/api/categories/${cat.id}`, {
    description: "patched",
  })
  assertOk("PATCH /api/categories/{categoryId}", cPatch, 200)

  // 9. Items — POST
  const iRes = await call("POST", "/api/menu/items", {
    menuId: menu.id,
    categoryId: cat.id,
    sku: `SMK-${Date.now()}`,
    name: "Smoke Burger",
    description: "Smoke test item",
    basePrice: 999,
    imageUrl: "https://example.com/img.jpg",
    prepMinutes: 12,
    station: "kitchen",
  })
  const item = assertOk("POST /api/menu/items", iRes, 201)
  if (!item) { await prisma.$disconnect(); process.exit(1) }

  // 10. Items — GET (filter by category)
  const iList = await call("GET", `/api/menu/items?categoryId=${cat.id}`)
  assertOk("GET /api/menu/items?categoryId", iList, 200)

  // 11. Items — GET by id
  const iGet = await call("GET", `/api/menu/items/${item.id}`)
  assertOk("GET /api/menu/items/{itemId}", iGet, 200)

  // 12. Items — PATCH
  const iPatch = await call("PATCH", `/api/menu/items/${item.id}`, {
    description: "updated description",
    prepMinutes: 20,
  })
  assertOk("PATCH /api/menu/items/{itemId}", iPatch, 200)

  // 13. Prices — POST
  const pRes = await call("POST", `/api/menu/items/${item.id}/prices`, {
    channel: "dine_in",
    amount: 1099,
    currency: "USD",
  })
  assertOk("POST /api/menu/items/{itemId}/prices", pRes, 201)

  // 14. Prices — GET
  const pList = await call("GET", `/api/menu/items/${item.id}/prices`)
  assertOk("GET /api/menu/items/{itemId}/prices", pList, 200)

  // 15. Availability — PUT
  const av = await call("PUT", `/api/menu/items/${item.id}/availability`, {
    inStock: false,
    reason: "smoke test",
  })
  assertOk("PUT /api/menu/items/{itemId}/availability", av, 200)

  // 15b. Availability — PUT (restore for downstream tests)
  const avRestore = await call("PUT", `/api/menu/items/${item.id}/availability`, {
    inStock: true,
  })
  assertOk("PUT /api/menu/items/{itemId}/availability (restore)", avRestore, 200)

  // 16. Availability — GET
  const avGet = await call("GET", `/api/menu/items/${item.id}/availability`)
  assertOk("GET /api/menu/items/{itemId}/availability", avGet, 200)

  // 17. Modifier group — POST with options
  const mgRes = await call("POST", "/api/menu/modifier-groups", {
    name: "Cooking preference",
    description: "How would you like it cooked?",
    minSelect: 1,
    maxSelect: 1,
    isRequired: true,
    repeatBehavior: "none",
    options: [
      { name: "Rare", priceDelta: 0, isDefault: false, isAvailable: true },
      { name: "Medium", priceDelta: 0, isDefault: true, isAvailable: true },
      { name: "Well done", priceDelta: 0, isDefault: false, isAvailable: true },
    ],
  })
  const mg = assertOk("POST /api/menu/modifier-groups", mgRes, 201)
  if (!mg) { await prisma.$disconnect(); process.exit(1) }

  // 18. Modifier group — GET list
  const mgList = await call("GET", "/api/menu/modifier-groups")
  assertOk("GET /api/menu/modifier-groups", mgList, 200)

  // 19. Attach modifier group to item
  const attach = await call("POST", `/api/menu/items/${item.id}/modifier-groups`, {
    modifierGroupId: mg.id,
    position: 0,
  })
  assertOk("POST /api/menu/items/{itemId}/modifier-groups", attach, 201)

  // 20. List attached modifier groups
  const attList = await call("GET", `/api/menu/items/${item.id}/modifier-groups`)
  const groupsAttached = assertOk("GET /api/menu/items/{itemId}/modifier-groups", attList, 200)
  const groupsValid = groupsAttached && Array.isArray(groupsAttached) && groupsAttached.length === 1 && groupsAttached[0].modifierGroup
  log("modifier-group attached has options", Boolean(groupsValid), groupsAttached ? `length=${groupsAttached.length}` : "")

  // 21. Attach duplicate → 409
  const dupAttach = await call("POST", `/api/menu/items/${item.id}/modifier-groups`, {
    modifierGroupId: mg.id,
  })
  assertStatus("POST duplicate attach", dupAttach, 409)

  // 22. Attach allergen to item
  const attAll = await call("POST", `/api/menu/items/${item.id}/allergens`, {
    allergenId: allergen.id,
    severity: "may_contain",
  })
  assertOk("POST /api/menu/items/{itemId}/allergens", attAll, 201)

  // 23. Duplicate allergen attach → 409
  const dupAll = await call("POST", `/api/menu/items/${item.id}/allergens`, {
    allergenId: allergen.id,
  })
  assertStatus("POST duplicate allergen attach", dupAll, 409)

  // Cleanup is OPTIONAL — leave data so subsequent smoke tests (e.g. carts)
  // can reuse menu items, categories, and menus. Toggle by env var.
  if (process.env.CLEAN === "1") {
    await prisma.itemModifierGroup.delete({ where: { menuItemId_modifierGroupId: { menuItemId: item.id, modifierGroupId: mg.id } } }).catch(() => {})
    await prisma.itemAllergen.delete({ where: { menuItemId_allergenId: { menuItemId: item.id, allergenId: allergen.id } } }).catch(() => {})
    await prisma.modifierGroup.delete({ where: { id: mg.id } }).catch(() => {})
    await prisma.price.deleteMany({ where: { menuItemId: item.id } })
    await prisma.itemAvailability.deleteMany({ where: { menuItemId: item.id } })
    await prisma.menuItem.delete({ where: { id: item.id } })
    await prisma.category.delete({ where: { id: cat.id } }).catch(() => {})
    await prisma.menu.delete({ where: { id: menu.id } }).catch(() => {})
    await prisma.allergen.delete({ where: { id: allergen.id } }).catch(() => {})
    console.log("(cleanup performed — set CLEAN=1 to remove test data)")
  } else {
    console.log(`(kept ${item.id}, ${cat.id}, ${menu.id}, ${mg.id} for downstream tests)`)
  }

  await prisma.$disconnect()
  console.log("\nDone.")
}

main().catch((e) => {
  console.error(e)
  prisma.$disconnect()
  process.exit(1)
})