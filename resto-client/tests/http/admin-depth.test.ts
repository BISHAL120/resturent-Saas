import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as listCustomersRoute } from "../../app/api/v1/admin/customers/route"
import { GET as getCustomerRoute, PATCH as updateCustomerRoute } from "../../app/api/v1/admin/customers/[customerId]/route"
import { GET as listEmployeesRoute, POST as createEmployeeRoute } from "../../app/api/v1/admin/employees/route"
import { DELETE as deleteEmployeeRoute, PATCH as updateEmployeeRoute } from "../../app/api/v1/admin/employees/[employeeId]/route"
import { GET as summaryRoute } from "../../app/api/v1/admin/finance/summary/route"
import { GET as salesRoute } from "../../app/api/v1/admin/reports/sales/route"
import { GET as menuReportRoute } from "../../app/api/v1/admin/reports/menu-performance/route"
import { GET as auditRoute } from "../../app/api/v1/admin/audit-logs/route"

import { prisma, resetDatabase } from "../helpers/db"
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

async function staffCookie(
  tenant: Tenant,
  roles: Array<"Manager" | "Waiter">,
): Promise<string> {
  const user = await createUser({ email: roles[0]?.toLowerCase() + "-ad-" + tenant.slug + "@test.local" })
  await addMember(tenant.organizationId, user.id, roles)
  return signInCookie(user.id)
}

async function seedSale(tenant: Tenant) {
  const branch = await createBranch(tenant.organizationId, {
    taxRateBps: 0,
    serviceChargeBps: 0,
  })
  const order = await prisma.order.create({
    data: {
      organizationId: tenant.organizationId,
      branchId: branch.id,
      publicReference: "ORD-HTTP-" + tenant.slug.slice(-5).toUpperCase(),
      status: "submitted",
      subtotalMinor: 1000,
      totalMinor: 1000,
      updatedAt: new Date(),
    },
    select: { id: true },
  })
  await prisma.payment.create({
    data: {
      organizationId: tenant.organizationId,
      orderId: order.id,
      type: "payment",
      method: "card",
      amountMinor: 1000,
      status: "captured",
      reference: "PAY-HTTP-" + tenant.slug.slice(-5).toUpperCase(),
    },
  })
  return { branch, order }
}

beforeEach(async () => {
  await resetDatabase()
})

test("customers list, update and validate", async () => {
  const tenant = await createSignedInTenant()
  const customer = await prisma.customer.create({
    data: {
      organizationId: tenant.organizationId,
      name: "Nadia",
      phone: "+8801700000001",
      updatedAt: new Date(),
    },
    select: { id: true },
  })

  const list = await listCustomersRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/customers?q=nadia"), cookie: tenant.cookie }),
  )
  expectStatus(list, 200)
  assert.equal(((await jsonOf(list)).data as { items: unknown[] }).items.length, 1)

  const detail = await getCustomerRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/customers/" + customer.id), cookie: tenant.cookie }),
    { params: Promise.resolve({ customerId: customer.id }) },
  )
  expectStatus(detail, 200)

  const invalid = await updateCustomerRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/customers/" + customer.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: {},
    }),
    { params: Promise.resolve({ customerId: customer.id }) },
  )
  expectStatus(invalid, 400)

  const updated = await updateCustomerRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/customers/" + customer.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { notes: "VIP", marketingOptIn: true },
    }),
    { params: Promise.resolve({ customerId: customer.id }) },
  )
  expectStatus(updated, 200)
  assert.equal(((await jsonOf(updated)).data as { marketingOptIn: boolean }).marketingOptIn, true)
})

test("employees CRUD is admin-only", async () => {
  const tenant = await createSignedInTenant()
  const manager = await staffCookie(tenant, ["Manager"])

  const forbidden = await createEmployeeRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/employees"),
      method: "POST",
      cookie: manager,
      body: { name: "Nope", roleTitle: "Waiter" },
    }),
  )
  expectStatus(forbidden, 403)

  const created = await createEmployeeRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/employees"),
      method: "POST",
      cookie: tenant.cookie,
      body: { name: "Sara", roleTitle: "Waiter", employmentType: "part_time" },
    }),
  )
  expectStatus(created, 201)
  const employeeId = ((await jsonOf(created)).data as { id: string }).id

  const list = await listEmployeesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/employees"), cookie: tenant.cookie }),
  )
  expectStatus(list, 200)

  const patched = await updateEmployeeRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/employees/" + employeeId),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { status: "inactive" },
    }),
    { params: Promise.resolve({ employeeId }) },
  )
  expectStatus(patched, 200)

  const removed = await deleteEmployeeRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/employees/" + employeeId),
      method: "DELETE",
      cookie: tenant.cookie,
    }),
    { params: Promise.resolve({ employeeId }) },
  )
  expectStatus(removed, 200)
})

test("finance, sales, menu and audit reports are admin-only and scoped", async () => {
  const tenant = await createSignedInTenant()
  await seedSale(tenant)
  const manager = await staffCookie(tenant, ["Manager"])

  const now = new Date()
  const from = new Date(now.getTime() - 3600_000).toISOString()
  const to = new Date(now.getTime() + 3600_000).toISOString()
  const range = "?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to)

  const summary = await summaryRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/finance/summary" + range), cookie: tenant.cookie }),
  )
  expectStatus(summary, 200)
  const summaryData = (await jsonOf(summary)).data as {
    orders: { count: number; grossMinor: number }
    payments: { capturedMinor: number }
  }
  assert.equal(summaryData.orders.count, 1)
  assert.equal(summaryData.orders.grossMinor, 1000)
  assert.equal(summaryData.payments.capturedMinor, 1000)

  const sales = await salesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/reports/sales" + range), cookie: tenant.cookie }),
  )
  expectStatus(sales, 200)
  assert.equal(((await jsonOf(sales)).data as { days: unknown[] }).days.length, 1)

  const menu = await menuReportRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/reports/menu-performance" + range), cookie: tenant.cookie }),
  )
  expectStatus(menu, 200)

  const invalidRange = await summaryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/finance/summary?from=2026-02-01T00:00:00.000Z&to=2026-01-01T00:00:00.000Z"),
      cookie: tenant.cookie,
    }),
  )
  expectStatus(invalidRange, 400)

  const managerReports = await summaryRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/finance/summary" + range), cookie: manager }),
  )
  expectStatus(managerReports, 403)

  const audit = await auditRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/audit-logs?action=payment.captured"),
      cookie: tenant.cookie,
    }),
  )
  expectStatus(audit, 200)

  const other = await createSignedInTenant({ slug: "reports-other" })
  const otherSummary = await summaryRoute(
    apiRequest({ url: url(other.slug, "/api/v1/admin/finance/summary" + range), cookie: other.cookie }),
  )
  expectStatus(otherSummary, 200)
  assert.equal(((await jsonOf(otherSummary)).data as { orders: { count: number } }).orders.count, 0)
})

test("report and CRM endpoints require authentication", async () => {
  const tenant = await createSignedInTenant()
  const response = await auditRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/audit-logs") }),
  )
  expectStatus(response, 401)
  assert.equal((await errorOf(response)).code, "UNAUTHENTICATED")
})
