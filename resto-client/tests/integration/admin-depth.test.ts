import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { addCategory, addItem } from "../../modules/catalog"
import { addTable, seatTable } from "../../modules/floor"
import { createWaiterOrder } from "../../modules/orders"
import { capturePayment } from "../../modules/payments"
import { editCustomer, getCustomer, listCustomerPage } from "../../modules/crm"
import { addEmployee, editEmployee, getEmployees, removeEmployee } from "../../modules/workforce"
import {
  auditLogPage,
  financeSummary,
  menuReport,
  parseRange,
  salesReport,
} from "../../modules/reporting"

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

async function setupWithSale() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })
  const admin = ctxOf(tenant)

  const table = await addTable(admin, { label: "T1", seats: 4 }, "req_t")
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
      items: [{ menuItemId: item.id, quantity: 2 }],
    },
    "admin-round-key-1",
    "req_o",
  )
  await capturePayment(
    admin,
    order.id,
    { method: "card", amountMinor: 2000 },
    "admin-round-pay-1",
    "req_p",
  )

  return { tenant, admin, order, item }
}

beforeEach(async () => {
  await resetDatabase()
})

test("customers are searchable, editable and audited", async () => {
  const { tenant, admin } = await setupWithSale()
  const customer = await prisma.customer.create({
    data: {
      organizationId: tenant.organizationId,
      name: "Nadia Rahman",
      phone: "+8801700000001",
      updatedAt: new Date(),
    },
    select: { id: true },
  })

  const page = await listCustomerPage(admin, { q: "nadia" })
  assert.equal(page.items.length, 1)

  const updated = await editCustomer(
    admin,
    customer.id,
    { notes: "Prefers window seat", marketingOptIn: true },
    "req_cust",
  )
  assert.equal(updated.notes, "Prefers window seat")
  assert.equal(updated.marketingOptIn, true)

  const audit = await prisma.auditLog.count({
    where: { organizationId: tenant.organizationId, action: "customer.updated" },
  })
  assert.equal(audit, 1)

  const other = await createSignedInTenant({ slug: "crm-other" })
  await assert.rejects(
    () => getCustomer(ctxOf(other), customer.id),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
})

test("employees can be created, edited and removed", async () => {
  const { tenant, admin } = await setupWithSale()

  const created = await addEmployee(
    admin,
    { name: "Sara Chen", roleTitle: "Waiter", employmentType: "part_time" },
    "req_e1",
  )
  assert.equal(created.status, "active")

  const updated = await editEmployee(
    admin,
    created.id,
    { roleTitle: "Head Waiter", status: "inactive" },
    "req_e2",
  )
  assert.equal(updated.roleTitle, "Head Waiter")
  assert.equal(updated.status, "inactive")

  assert.equal((await getEmployees(admin)).length, 1)
  await removeEmployee(admin, created.id, "req_e3")
  assert.equal((await getEmployees(admin)).length, 0)

  const count = await prisma.auditLog.count({
    where: {
      organizationId: tenant.organizationId,
      entityType: "Employee",
    },
  })
  assert.equal(count, 3)
})

test("finance, sales and menu reports aggregate the seed sale", async () => {
  const { admin, item } = await setupWithSale()
  const to = new Date(Date.now() + 3600_000)
  const from = new Date(Date.now() - 3600_000)

  const summary = await financeSummary(admin, { from, to })
  assert.equal(summary.orders.count, 1)
  assert.equal(summary.orders.grossMinor, 2000)
  assert.equal(summary.payments.capturedMinor, 2000)
  assert.equal(summary.payments.netMinor, 2000)
  assert.equal(summary.payments.methods[0]?.method, "card")

  const sales = await salesReport(admin, { from, to })
  assert.equal(sales.days.length, 1)
  assert.equal(sales.days[0]?.grossMinor, 2000)

  const menu = await menuReport(admin, { from, to })
  assert.equal(menu.items[0]?.menuItemId, item.id)
  assert.equal(menu.items[0]?.quantity, 2)
  assert.equal(menu.items[0]?.revenueMinor, 2000)
})

test("audit logs filter by action and stay tenant scoped", async () => {
  const { tenant, admin } = await setupWithSale()

  const page = await auditLogPage(admin, { action: "payment.captured" })
  assert.equal(page.items.length, 1)

  const all = await auditLogPage(admin, {})
  assert.ok(all.items.length >= 3)

  const other = await createSignedInTenant({ slug: "audit-other" })
  const otherPage = await auditLogPage(ctxOf(other), {})
  assert.equal(otherPage.items.length, 0)

  const filtered = await auditLogPage(admin, { entityType: "Order" })
  assert.ok(filtered.items.every((row) => row.entityType === "Order"))
  assert.ok(
    filtered.items.some((row) => row.entityType === "Order"),
  )
  void tenant
})

test("report ranges are validated", () => {
  assert.throws(
    () => parseRange("2026-02-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z"),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )
  assert.throws(
    () => parseRange("2024-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z"),
    (error: unknown) => isAppError(error) && error.code === "VALIDATION_ERROR",
  )
  const range = parseRange(undefined, undefined, new Date("2026-01-02T00:00:00.000Z"))
  assert.equal(range.to.toISOString(), "2026-01-02T00:00:00.000Z")
  assert.equal(range.from.toISOString(), "2026-01-01T00:00:00.000Z")
})
