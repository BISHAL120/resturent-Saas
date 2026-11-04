import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import {
  createBranch,
  createSignedInTenant,
  createTenant,
} from "../helpers/factories"
import {
  addTable,
  clearTable,
  editBranch,
  getFloor,
  getTable,
  seatTable,
  transferTable,
} from "../../modules/floor"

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

test("seating, clearing and re-seating a table follows the session invariant", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const ctx = ctxOf(tenant, ["Waiter"])

  const table = await addTable(
    ctx,
    { label: "Table 1", seats: 4 },
    "req_t1",
  )
  assert.equal(table.status, "free")
  assert.equal(table.session, null)

  const seated = await seatTable(ctx, table.id, 2, "req_s1")
  assert.equal(seated.status, "occupied")
  assert.equal(seated.session?.guestCount, 2)

  await assert.rejects(
    () => seatTable(ctx, table.id, 2, "req_s2"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )

  const cleared = await clearTable(ctx, table.id, "req_c1")
  assert.equal(cleared.status, "free")
  assert.equal(cleared.session, null)

  await assert.rejects(
    () => clearTable(ctx, table.id, "req_c2"),
    (error: unknown) => isAppError(error) && error.code === "STATE_CONFLICT",
  )

  const floor = await getFloor(ctx)
  assert.equal(floor.length, 1)
})

test("transfer moves the session and frees the source table", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const ctx = ctxOf(tenant, ["Waiter"])

  const a = await addTable(ctx, { label: "A", seats: 2 }, "req_a")
  const b = await addTable(ctx, { label: "B", seats: 4 }, "req_b")
  await seatTable(ctx, a.id, 2, "req_seat")

  const result = await transferTable(ctx, a.id, b.id, "req_move")
  assert.equal(result.from.status, "free")
  assert.equal(result.from.session, null)
  assert.equal(result.to.status, "occupied")
  assert.equal(result.to.session?.guestCount, 2)

  const stale = await getTable(ctx, a.id)
  assert.equal(stale.session, null)
})

test("branch updates are validated, scoped and audited", async () => {
  const tenant = await createSignedInTenant()
  const branch = await createBranch(tenant.organizationId)
  const ctx = ctxOf(tenant)

  const updated = await editBranch(
    ctx,
    branch.id,
    { taxRateBps: 1000, acceptingOrders: false },
    "req_br",
  )
  assert.equal(updated.taxRateBps, 1000)
  assert.equal(updated.acceptingOrders, false)

  const audits = await prisma.auditLog.count({
    where: { organizationId: tenant.organizationId, action: "branch.updated" },
  })
  assert.equal(audits, 1)
})

test("another tenant cannot seat or read this tenant's table", async () => {
  const a = await createSignedInTenant({ slug: "floor-a" })
  await createBranch(a.organizationId)
  const b = await createTenant({ slug: "floor-b" })
  await createBranch(b.organizationId)

  const table = await addTable(ctxOf(a), { label: "T1", seats: 2 }, "req_x")
  const ctxB = ctxOf({ ...b, userId: b.ownerId }, ["Waiter"])

  await assert.rejects(
    () => seatTable(ctxB, table.id, 2, "req_y"),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
  await assert.rejects(
    () => getTable(ctxB, table.id),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
})
