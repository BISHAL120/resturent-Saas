import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import { createSignedInTenant, createTenant } from "../helpers/factories"
import {
  addCategory,
  addItem,
  changeAvailability,
  editItem,
  getAdminMenu,
  getWaiterMenu,
  removeCategory,
} from "../../modules/catalog"

function ctxOf(
  tenant: { organizationId: string; slug: string; userId: string },
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen"> = ["Admin"],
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

beforeEach(async () => {
  await resetDatabase()
})

test("category and item lifecycle persists and is audited", async () => {
  const tenant = await createSignedInTenant()
  const ctx = ctxOf(tenant)

  const category = await addCategory(ctx, { name: "Starters" }, "req_c1")
  const item = await addItem(
    ctx,
    {
      categoryId: category.id,
      name: "Truffle Fries",
      priceMinor: 650,
      station: "Fryer",
    },
    "req_i1",
  )

  assert.equal(item.priceMinor, 650)
  const menu = await getAdminMenu(ctx)
  assert.equal(menu.length, 1)
  assert.equal(menu[0]?.items.length, 1)

  const audits = await prisma.auditLog.count({
    where: { organizationId: tenant.organizationId },
  })
  assert.equal(audits, 2)
})

test("a category with items cannot be deleted", async () => {
  const tenant = await createSignedInTenant()
  const ctx = ctxOf(tenant)
  const category = await addCategory(ctx, { name: "Mains" }, "req_c2")
  await addItem(ctx, { categoryId: category.id, name: "Steak", priceMinor: 2400 }, "req_i2")

  await assert.rejects(
    () => removeCategory(ctx, category.id, "req_c3"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )
})

test("availability hides the item from the waiter menu until it expires", async () => {
  const tenant = await createSignedInTenant()
  const ctx = ctxOf(tenant)
  const category = await addCategory(ctx, { name: "Drinks" }, "req_c4")
  const item = await addItem(
    ctx,
    { categoryId: category.id, name: "Lemonade", priceMinor: 350 },
    "req_i4",
  )

  const soldOut = await changeAvailability(
    ctx,
    item.id,
    { available: false, soldOutUntil: new Date(Date.now() + 3600_000).toISOString() },
    "req_a1",
  )
  assert.equal(soldOut.available, false)
  assert.equal((await getWaiterMenu(ctx)).length, 0)

  const future = new Date(Date.now() - 1000).toISOString()
  await prisma.menuItem.update({
    where: { id: item.id },
    data: { available: true, soldOutUntil: new Date(future) },
  })
  const visible = await getWaiterMenu(ctx)
  assert.equal(visible.length, 1)

  const restored = await changeAvailability(ctx, item.id, { available: true }, "req_a2")
  assert.equal(restored.soldOutUntil, null)
})

test("another tenant cannot edit an item", async () => {
  const a = await createSignedInTenant({ slug: "catalog-a" })
  const b = await createTenant({ slug: "catalog-b" })
  const ctxA = ctxOf(a)

  const category = await addCategory(ctxA, { name: "Sides" }, "req_c5")
  const item = await addItem(
    ctxA,
    { categoryId: category.id, name: "Rice", priceMinor: 200 },
    "req_i5",
  )

  const ctxB = ctxOf({ ...b, userId: b.ownerId })
  await assert.rejects(
    () => editItem(ctxB, item.id, { priceMinor: 100 }, "req_i6"),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
})
