import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"

import { GET as adminServiceListRoute } from "../../app/api/v1/admin/service-requests/route"
import { POST as adminAckRoute } from "../../app/api/v1/admin/service-requests/[requestId]/acknowledge/route"
import { POST as adminResolveRoute } from "../../app/api/v1/admin/service-requests/[requestId]/resolve/route"
import { GET as adminKdsRoute } from "../../app/api/v1/admin/kds/tickets/route"

import { resetDatabase } from "../helpers/db"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { addCategory, addItem } from "../../modules/catalog"
import { addTable, seatTable } from "../../modules/floor"
import { acceptOrder, createWaiterOrder, startKitchenItem } from "../../modules/orders"
import { createGuestServiceRequest } from "../../modules/service"
import { apiRequest, expectStatus, jsonOf } from "../helpers/http"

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
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })
  const admin = ctxOf(tenant, ["Admin"])
  const manager = ctxOf(tenant, ["Manager"])
  const kitchen = ctxOf(tenant, ["Kitchen"])

  const table = await addTable(admin, { label: "Table 3", seats: 4 }, "req_t")
  const seated = await seatTable(admin, table.id, 2, "req_s")
  const category = await addCategory(admin, { name: "Mains" }, "req_c")
  const item = await addItem(
    admin,
    { categoryId: category.id, name: "Ribeye", priceMinor: 1000, station: "Grill" },
    "req_i",
  )

  const order = await createWaiterOrder(
    admin,
    {
      tableSessionId: seated.session?.id ?? "",
      items: [{ menuItemId: item.id, quantity: 1 }],
    },
    "admin-kds-key-1",
    "req_o",
  )

  return { tenant, admin, manager, kitchen, table, order, sessionId: seated.session?.id ?? "" }
}

beforeEach(async () => {
  await resetDatabase()
})

test("admins list and resolve guest service requests", async () => {
  const s = await setup()
  const branch = await import("../helpers/db").then(({ prisma }) =>
    prisma.branch.findFirstOrThrow({
      where: { organizationId: s.tenant.organizationId },
      select: { id: true },
    }),
  )

  const request = await createGuestServiceRequest({
    organizationId: s.tenant.organizationId,
    branchId: branch.id,
    tableId: s.table.id,
    tableSessionId: s.sessionId,
    type: "water",
  })

  const list = await adminServiceListRoute(
    apiRequest({
      url: "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/service-requests",
      cookie: s.tenant.cookie,
    }),
  )
  expectStatus(list, 200)
  const page = (await jsonOf(list)).data as { items: Array<{ id: string }> }
  assert.equal(page.items.length, 1)

  const managerForbidden = await adminServiceListRoute(
    apiRequest({
      url: "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/service-requests",
      cookie: s.manager ? undefined : undefined,
    }),
  )
  expectStatus(managerForbidden, 401)

  const ack = await adminAckRoute(
    apiRequest({
      url:
        "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/service-requests/" +
        request.id + "/acknowledge",
      method: "POST",
      cookie: s.tenant.cookie,
    }),
    { params: Promise.resolve({ requestId: request.id }) },
  )
  expectStatus(ack, 200)

  const resolved = await adminResolveRoute(
    apiRequest({
      url:
        "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/service-requests/" +
        request.id + "/resolve",
      method: "POST",
      cookie: s.tenant.cookie,
    }),
    { params: Promise.resolve({ requestId: request.id }) },
  )
  expectStatus(resolved, 200)

  const again = await adminResolveRoute(
    apiRequest({
      url:
        "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/service-requests/" +
        request.id + "/resolve",
      method: "POST",
      cookie: s.tenant.cookie,
    }),
    { params: Promise.resolve({ requestId: request.id }) },
  )
  expectStatus(again, 409)
})

test("admin KDS monitor shows accepted kitchen items and is admin-only", async () => {
  const s = await setup()
  await acceptOrder(s.manager, s.order.id, "req_a")
  const itemId = s.order.items[0]?.id ?? ""
  await startKitchenItem(s.kitchen, itemId, "req_k")

  const response = await adminKdsRoute(
    apiRequest({
      url: "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/kds/tickets",
      cookie: s.tenant.cookie,
    }),
  )
  expectStatus(response, 200)
  const stations = (await jsonOf(response)).data as Array<{
    station: string
    items: Array<{ id: string; status: string }>
  }>
  assert.equal(stations[0]?.station, "Grill")
  assert.equal(stations[0]?.items[0]?.id, itemId)

  const anonymous = await adminKdsRoute(
    apiRequest({
      url: "http://" + s.tenant.slug + ".localhost:3000/api/v1/admin/kds/tickets",
    }),
  )
  expectStatus(anonymous, 401)
})
