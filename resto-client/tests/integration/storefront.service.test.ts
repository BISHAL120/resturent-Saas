import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase } from "../helpers/db"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { addCategory, addItem } from "../../modules/catalog"
import { addTable } from "../../modules/floor"
import {
  acknowledgeServiceRequest,
  createGuestServiceRequest,
  listServiceRequests,
  resolveServiceRequest,
} from "../../modules/service"
import { callWaiter, placeOrder, quote, trackOrder } from "../../modules/storefront"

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
  const waiter = ctxOf(tenant, ["Waiter"])
  const guest = ctxOf(tenant, null)

  const table = await addTable(admin, { label: "Table 5", seats: 4 }, "req_t")
  const category = await addCategory(admin, { name: "Mains" }, "req_c")
  const item = await addItem(
    admin,
    { categoryId: category.id, name: "Ribeye", priceMinor: 1000, station: "Grill" },
    "req_i",
  )

  return { tenant, admin, waiter, guest, table, item }
}

beforeEach(async () => {
  await resetDatabase()
})

test("guest service requests move open -> acknowledged -> resolved", async () => {
  const s = await setup()
  const branches = await import("../helpers/db").then(({ prisma }) =>
    prisma.branch.findFirstOrThrow({ where: { organizationId: s.tenant.organizationId }, select: { id: true } }),
  )

  const request = await createGuestServiceRequest({
    organizationId: s.tenant.organizationId,
    branchId: branches.id,
    tableId: s.table.id,
    type: "water",
    note: "Two glasses",
  })
  assert.equal(request.status, "open")

  const listed = await listServiceRequests(s.waiter, {})
  assert.equal(listed.items.length, 1)
  assert.equal(listed.items[0]?.tableLabel, "Table 5")

  const acknowledged = await acknowledgeServiceRequest(s.waiter, request.id, "req_a")
  assert.equal(acknowledged.status, "acknowledged")
  assert.ok(acknowledged.acknowledgedAt)

  const resolved = await resolveServiceRequest(s.waiter, request.id, "req_r")
  assert.equal(resolved.status, "resolved")

  await assert.rejects(
    () => resolveServiceRequest(s.waiter, request.id, "req_r2"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )
})

test("guest ordering, quoting and tracking work with a token", async () => {
  const s = await setup()

  const quoteResult = await quote(s.guest, {
    tableId: s.table.id,
    items: [{ menuItemId: s.item.id, quantity: 2 }],
  })
  assert.equal(quoteResult.totalMinor, 2000)

  seq += 1
  const placed = await placeOrder(
    s.guest,
    {
      tableId: s.table.id,
      items: [{ menuItemId: s.item.id, quantity: 2 }],
      guestName: "Guest",
    },
    "store-key-" + seq,
    "req_o",
  )
  assert.equal(placed.order.totalMinor, 2000)
  assert.equal(placed.order.channel, "dine_in")
  assert.equal(placed.trackingToken.length, 48)

  const replay = await placeOrder(
    s.guest,
    {
      tableId: s.table.id,
      items: [{ menuItemId: s.item.id, quantity: 2 }],
      guestName: "Guest",
    },
    "store-key-" + seq,
    "req_o2",
  )
  assert.equal(replay.order.id, placed.order.id)
  assert.equal(replay.trackingToken, placed.trackingToken)

  const tracked = await trackOrder(s.guest, placed.order.publicReference, placed.trackingToken)
  assert.equal(tracked.order.id, placed.order.id)
  assert.equal(tracked.timeline[0]?.key, "placed")
  assert.equal(tracked.timeline[0]?.done, true)

  await assert.rejects(
    () => trackOrder(s.guest, placed.order.publicReference, "wrong-token"),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )

  const call = await callWaiter(
    s.guest,
    placed.order.publicReference,
    placed.trackingToken,
    { type: "bill" },
  )
  assert.equal(call.tableId, s.table.id)

  const staffQueue = await listServiceRequests(s.waiter, { status: "open" })
  assert.equal(staffQueue.items.length, 1)
})

test("guest orders reject unknown tables and unavailable items", async () => {
  const s = await setup()
  const guest = s.guest

  await assert.rejects(
    () =>
      quote(guest, {
        tableId: "does-not-exist",
        items: [{ menuItemId: s.item.id, quantity: 1 }],
      }),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )

  const { prisma } = await import("../helpers/db")
  await prisma.menuItem.update({
    where: { id: s.item.id },
    data: { available: false },
  })

  await assert.rejects(
    () => quote(guest, { items: [{ menuItemId: s.item.id, quantity: 1 }] }),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )
})
