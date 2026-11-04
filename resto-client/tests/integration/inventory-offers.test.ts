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
  cancelOrder,
  createWaiterOrder,
} from "../../modules/orders"
import {
  addIngredient,
  addStockMovement,
  getIngredients,
  getLowStock,
  setRecipe,
} from "../../modules/inventory"
import { addOffer } from "../../modules/offers"
import { placeOrder, quote } from "../../modules/storefront"

function ctxOf(
  tenant: { organizationId: string; slug: string; userId: string },
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen"> | null,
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
    user: roles ? { id: tenant.userId, email: "owner@test.local", name: "Owner" } : null,
    member: roles ? { id: "mem_test", role: "owner", roles } : null,
  }
}

let seq = 0

async function setup() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })
  const admin = ctxOf(tenant, ["Admin"])
  const guest = ctxOf(tenant, null)

  const table = await addTable(admin, { label: "T1", seats: 4 }, "req_t")
  const seated = await seatTable(admin, table.id, 2, "req_s")
  const category = await addCategory(admin, { name: "Mains" }, "req_c")
  const item = await addItem(
    admin,
    { categoryId: category.id, name: "Ribeye", priceMinor: 1000, station: "Grill" },
    "req_i",
  )
  return { tenant, admin, guest, table, sessionId: seated.session?.id ?? "", item }
}

beforeEach(async () => {
  await resetDatabase()
})

test("accepting an order deducts recipe stock and cancelling restores it", async () => {
  const s = await setup()
  const ingredient = await addIngredient(
    s.admin,
    { name: "Beef", sku: "BEEF-1", unit: "g", reorderLevel: 10, quantity: 100 },
    "req_ing",
  )
  await setRecipe(
    s.admin,
    s.item.id,
    [{ ingredientId: ingredient.id, quantity: 20 }],
    "req_recipe",
  )

  const order = await createWaiterOrder(
    s.admin,
    {
      tableSessionId: s.sessionId,
      items: [{ menuItemId: s.item.id, quantity: 3 }],
    },
    "inv-key-1",
    "req_o",
  )

  await acceptOrder(s.admin, order.id, "req_a")
  let stock = await getIngredients(s.admin)
  assert.equal(stock[0]?.quantity, 40)

  await cancelOrder(s.admin, order.id, "Guest changed mind", "req_c")
  stock = await getIngredients(s.admin)
  assert.equal(stock[0]?.quantity, 100)

  const movements = await prisma.stockMovement.count({
    where: { organizationId: s.tenant.organizationId },
  })
  assert.equal(movements, 2)
})

test("low stock and manual movements update the ledger", async () => {
  const s = await setup()
  const ingredient = await addIngredient(
    s.admin,
    { name: "Truffle", sku: "TRF-1", unit: "g", reorderLevel: 20, quantity: 15 },
    "req_ing2",
  )
  assert.equal((await getLowStock(s.admin)).length, 1)

  const result = await addStockMovement(
    s.admin,
    ingredient.id,
    { type: "receipt", delta: 50, reason: "Delivery" },
    "req_m",
  )
  assert.equal(result.ingredient?.quantity, 65)
  assert.equal((await getLowStock(s.admin)).length, 0)

  await addStockMovement(
    s.admin,
    ingredient.id,
    { type: "waste", delta: -50, reason: "Spoiled" },
    "req_m2",
  )
  assert.equal((await getLowStock(s.admin)).length, 1)
})

test("storefront quotes and orders apply a valid offer", async () => {
  const s = await setup()
  const offer = await addOffer(
    s.admin,
    {
      code: "save10",
      title: "10% off",
      type: "percent",
      value: 10,
      minOrderMinor: 1000,
    },
    "req_offer",
  )
  assert.equal(offer.code, "SAVE10")

  const quoted = await quote(s.guest, {
    tableId: s.table.id,
    items: [{ menuItemId: s.item.id, quantity: 2 }],
    offerCode: "save10",
  })
  assert.equal(quoted.subtotalMinor, 2000)
  assert.equal(quoted.discountMinor, 200)
  assert.equal(quoted.totalMinor, 1800)

  seq += 1
  const placed = await placeOrder(
    s.guest,
    {
      tableId: s.table.id,
      items: [{ menuItemId: s.item.id, quantity: 2 }],
      offerCode: "SAVE10",
    },
    "offer-key-" + seq,
    "req_o2",
  )
  assert.equal(placed.order.discountMinor, 200)
  assert.equal(placed.order.totalMinor, 1800)

  const redemption = await prisma.offerRedemption.findFirst({
    where: { organizationId: s.tenant.organizationId, offerId: offer.id },
  })
  assert.ok(redemption)
  assert.equal(redemption?.amountMinor, 200)

  const reloaded = await prisma.offer.findUniqueOrThrow({ where: { id: offer.id } })
  assert.equal(reloaded.redemptionCount, 1)
})

test("invalid, expired and below-minimum offers are rejected", async () => {
  const s = await setup()

  await assert.rejects(
    () =>
      quote(s.guest, {
        items: [{ menuItemId: s.item.id, quantity: 1 }],
        offerCode: "NOPE",
      }),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )

  await addOffer(
    s.admin,
    {
      code: "BIG",
      title: "Big spend",
      type: "fixed",
      value: 500,
      minOrderMinor: 5000,
    },
    "req_offer2",
  )
  await assert.rejects(
    () =>
      quote(s.guest, {
        items: [{ menuItemId: s.item.id, quantity: 1 }],
        offerCode: "BIG",
      }),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )

  await addOffer(
    s.admin,
    {
      code: "OLD",
      title: "Expired",
      type: "percent",
      value: 10,
      endsAt: new Date(Date.now() - 3600_000).toISOString(),
    },
    "req_offer3",
  )
  await assert.rejects(
    () =>
      quote(s.guest, {
        items: [{ menuItemId: s.item.id, quantity: 1 }],
        offerCode: "OLD",
      }),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )
})
