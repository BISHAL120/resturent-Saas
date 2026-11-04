import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import { addMember, createBranch, createSignedInTenant, createUser, signInCookie } from "../helpers/factories"
import { addCategory, addItem } from "../../modules/catalog"
import { addTable, seatTable } from "../../modules/floor"
import {
  acceptOrder,
  cancelOrder,
  createWaiterOrder,
  getOrder,
  listOrderPage,
  readyKitchenItem,
  serveItem,
  startKitchenItem,
} from "../../modules/orders"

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

async function setup() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { serviceChargeBps: 1000 })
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

  return {
    tenant,
    admin,
    waiter,
    manager,
    kitchen,
    sessionId: seated.session?.id ?? "",
    item,
  }
}

beforeEach(async () => {
  await resetDatabase()
})

test("creating an order prices from the catalog and is idempotent", async () => {
  const s = await setup()
  const input = {
    tableSessionId: s.sessionId,
    items: [{ menuItemId: s.item.id, quantity: 2 }],
  }

  const order = await createWaiterOrder(s.waiter, input, "idem-key-0001", "req_o1")
  assert.equal(order.status, "submitted")
  assert.equal(order.subtotalMinor, 2000)
  assert.equal(order.taxMinor, 165)
  assert.equal(order.serviceChargeMinor, 200)
  assert.equal(order.totalMinor, 2365)
  assert.match(order.publicReference, /^ORD-[0-9A-F]{6}$/)

  const replay = await createWaiterOrder(s.waiter, input, "idem-key-0001", "req_o2")
  assert.equal(replay.id, order.id)

  await assert.rejects(
    () =>
      createWaiterOrder(
        s.waiter,
        { ...input, items: [{ menuItemId: s.item.id, quantity: 1 }] },
        "idem-key-0001",
        "req_o3",
      ),
    (error: unknown) => isAppError(error) && error.code === "IDEMPOTENCY_CONFLICT",
  )
})

test("the order moves through accept, kitchen and service", async () => {
  const s = await setup()
  const order = await createWaiterOrder(
    s.waiter,
    { tableSessionId: s.sessionId, items: [{ menuItemId: s.item.id, quantity: 1 }] },
    "idem-key-0002",
    "req_f1",
  )
  const itemId = order.items[0]?.id ?? ""

  await assert.rejects(
    () => startKitchenItem(s.kitchen, itemId, "req_f2"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )

  const accepted = await acceptOrder(s.manager, order.id, "req_f3")
  assert.equal(accepted.status, "accepted")

  const preparing = await startKitchenItem(s.kitchen, itemId, "req_f4")
  assert.equal(preparing.status, "preparing")
  assert.equal(preparing.items[0]?.status, "preparing")

  const ready = await readyKitchenItem(s.kitchen, itemId, "req_f5")
  assert.equal(ready.status, "ready")

  const served = await serveItem(s.waiter, order.id, itemId, "req_f6")
  assert.equal(served.status, "served")
  assert.equal(served.items[0]?.status, "served")
})

test("cancelling closes the order and its open items", async () => {
  const s = await setup()
  const order = await createWaiterOrder(
    s.waiter,
    { tableSessionId: s.sessionId, items: [{ menuItemId: s.item.id, quantity: 1 }] },
    "idem-key-0003",
    "req_c1",
  )

  const cancelled = await cancelOrder(s.manager, order.id, "Guest left", "req_c2")
  assert.equal(cancelled.status, "cancelled")
  assert.equal(cancelled.cancelReason, "Guest left")
  assert.equal(cancelled.items.every((item) => item.status === "cancelled"), true)

  await assert.rejects(
    () => cancelOrder(s.manager, order.id, "again", "req_c3"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )
})

test("orders are tenant scoped and listed with filters", async () => {
  const s = await setup()
  const order = await createWaiterOrder(
    s.waiter,
    { tableSessionId: s.sessionId, items: [{ menuItemId: s.item.id, quantity: 1 }] },
    "idem-key-0004",
    "req_l1",
  )

  const page = await listOrderPage(s.manager, { status: "submitted" })
  assert.equal(page.items.length, 1)
  assert.equal(page.items[0]?.id, order.id)

  const other = await createSignedInTenant({ slug: "orders-b" })
  const ctxB = ctxOf(other, ["Manager"])
  await assert.rejects(
    () => getOrder(ctxB, order.id),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )

  const audit = await prisma.auditLog.count({
    where: { organizationId: s.tenant.organizationId, action: "order.created" },
  })
  assert.equal(audit, 1)
})