import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as listBranchesRoute } from "../../app/api/v1/admin/branches/route"
import { PATCH as updateBranchRoute } from "../../app/api/v1/admin/branches/[branchId]/route"
import { GET as listTablesRoute, POST as createTableRoute } from "../../app/api/v1/admin/tables/route"
import { DELETE as deleteTableRoute } from "../../app/api/v1/admin/tables/[tableId]/route"
import { GET as managerFloorRoute } from "../../app/api/v1/manager/floor/route"
import { POST as managerClearRoute } from "../../app/api/v1/manager/floor/tables/[tableId]/clear/route"
import { POST as managerTransferRoute } from "../../app/api/v1/manager/floor/tables/[tableId]/transfer/route"
import { GET as waiterFloorRoute } from "../../app/api/v1/waiter/floor/route"
import { GET as waiterTableRoute } from "../../app/api/v1/waiter/tables/[tableId]/route"
import { POST as waiterSeatRoute } from "../../app/api/v1/waiter/tables/[tableId]/seat/route"

import { resetDatabase } from "../helpers/db"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

type Tenant = Awaited<ReturnType<typeof createSignedInTenant>>

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

async function createTable(tenant: Tenant, label: string, cookie = tenant.cookie) {
  const response = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie,
      body: { label, seats: 4 },
    }),
  )
  expectStatus(response, 201)
  return (await jsonOf(response)).data as { id: string; label: string; status: string }
}

async function staffCookie(
  tenant: Tenant,
  roles: Array<"Manager" | "Waiter" | "Kitchen">,
): Promise<string> {
  const user = await createUser({
    email: roles.join("-").toLowerCase() + "-" + tenant.slug + "@test.local",
  })
  await addMember(tenant.organizationId, user.id, roles)
  return signInCookie(user.id)
}

beforeEach(async () => {
  await resetDatabase()
})

test("admin creates tables and duplicates are rejected", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)

  const table = await createTable(tenant, "Table 1")
  assert.equal(table.status, "free")

  const duplicate = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: tenant.cookie,
      body: { label: "Table 1", seats: 2 },
    }),
  )
  expectStatus(duplicate, 409)
  assert.equal((await errorOf(duplicate)).code, "DUPLICATE")

  const list = await listTablesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/tables"), cookie: tenant.cookie }),
  )
  expectStatus(list, 200)
  assert.equal(((await jsonOf(list)).data as unknown[]).length, 1)
})

test("waiter seating is idempotent against conflicts and clearing frees the table", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const table = await createTable(tenant, "Table 2")
  const cookie = await staffCookie(tenant, ["Waiter"])
  const params = { params: Promise.resolve({ tableId: table.id }) }

  const seated = await waiterSeatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + table.id + "/seat"),
      method: "POST",
      cookie,
      body: { guestCount: 3 },
    }),
    params,
  )
  expectStatus(seated, 201)
  const seatedData = (await jsonOf(seated)).data as {
    status: string
    session: { guestCount: number }
  }
  assert.equal(seatedData.status, "occupied")
  assert.equal(seatedData.session.guestCount, 3)

  const again = await waiterSeatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + table.id + "/seat"),
      method: "POST",
      cookie,
      body: { guestCount: 2 },
    }),
    params,
  )
  expectStatus(again, 409)
  assert.equal((await errorOf(again)).code, "STATE_CONFLICT")

  const floor = await waiterFloorRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/waiter/floor"), cookie }),
  )
  expectStatus(floor, 200)
  const tables = (await jsonOf(floor)).data as Array<{ session: unknown }>
  assert.ok(tables[0]?.session)

  const cleared = await managerClearRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/floor/tables/" + table.id + "/clear"),
      method: "POST",
      cookie: await staffCookie(tenant, ["Manager"]),
    }),
    params,
  )
  expectStatus(cleared, 200)
  assert.equal(((await jsonOf(cleared)).data as { status: string }).status, "free")
})

test("manager transfers a session to a free table", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const a = await createTable(tenant, "A")
  const b = await createTable(tenant, "B")
  const waiter = await staffCookie(tenant, ["Waiter"])
  await waiterSeatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + a.id + "/seat"),
      method: "POST",
      cookie: waiter,
      body: { guestCount: 2 },
    }),
    { params: Promise.resolve({ tableId: a.id }) },
  )

  const manager = await staffCookie(tenant, ["Manager"])
  const floor = await managerFloorRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/manager/floor"), cookie: manager }),
  )
  expectStatus(floor, 200)

  const transfer = await managerTransferRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/floor/tables/" + a.id + "/transfer"),
      method: "POST",
      cookie: manager,
      body: { toTableId: b.id },
    }),
    { params: Promise.resolve({ tableId: a.id }) },
  )
  expectStatus(transfer, 200)
  const result = (await jsonOf(transfer)).data as {
    from: { status: string }
    to: { status: string; session: unknown }
  }
  assert.equal(result.from.status, "free")
  assert.equal(result.to.status, "occupied")
  assert.ok(result.to.session)
})

test("role boundaries hold across floor endpoints", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const table = await createTable(tenant, "T")
  const manager = await staffCookie(tenant, ["Manager"])
  const params = { params: Promise.resolve({ tableId: table.id }) }

  const managerSeat = await waiterSeatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + table.id + "/seat"),
      method: "POST",
      cookie: manager,
      body: { guestCount: 2 },
    }),
    params,
  )
  expectStatus(managerSeat, 403)

  const waiterCreate = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: await staffCookie(tenant, ["Waiter"]),
      body: { label: "Nope", seats: 2 },
    }),
  )
  expectStatus(waiterCreate, 403)

  const anonymous = await waiterFloorRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/waiter/floor") }),
  )
  expectStatus(anonymous, 401)
})

test("cross-tenant table reads return 404", async () => {
  const a = await createSignedInTenant({ slug: "floor-http-a" })
  const b = await createSignedInTenant({ slug: "floor-http-b" })
  await createBranch(a.organizationId)
  await createBranch(b.organizationId)
  const table = await createTable(a, "Secret")

  const response = await waiterTableRoute(
    apiRequest({
      url: url(b.slug, "/api/v1/waiter/tables/" + table.id),
      cookie: await staffCookie(b, ["Waiter"]),
    }),
    { params: Promise.resolve({ tableId: table.id }) },
  )
  expectStatus(response, 404)
})

test("a table with an open session cannot be deleted", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const table = await createTable(tenant, "Busy")
  const waiter = await staffCookie(tenant, ["Waiter"])
  const params = { params: Promise.resolve({ tableId: table.id }) }

  await waiterSeatRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/tables/" + table.id + "/seat"),
      method: "POST",
      cookie: waiter,
      body: { guestCount: 2 },
    }),
    params,
  )

  const response = await deleteTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables/" + table.id),
      method: "DELETE",
      cookie: tenant.cookie,
    }),
    params,
  )
  expectStatus(response, 409)
  assert.equal((await errorOf(response)).code, "STATE_CONFLICT")
})

test("branches list and update through validated endpoints", async () => {
  const tenant = await createSignedInTenant()
  const branch = await createBranch(tenant.organizationId)

  const list = await listBranchesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/branches"), cookie: tenant.cookie }),
  )
  expectStatus(list, 200)
  assert.equal(((await jsonOf(list)).data as unknown[]).length, 1)

  const invalid = await updateBranchRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/branches/" + branch.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { taxRateBps: 20_000 },
    }),
    { params: Promise.resolve({ branchId: branch.id }) },
  )
  expectStatus(invalid, 400)

  const updated = await updateBranchRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/branches/" + branch.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { acceptingOrders: false, notice: "Closed for a private event" },
    }),
    { params: Promise.resolve({ branchId: branch.id }) },
  )
  expectStatus(updated, 200)
  const data = (await jsonOf(updated)).data as { acceptingOrders: boolean }
  assert.equal(data.acceptingOrders, false)
})
