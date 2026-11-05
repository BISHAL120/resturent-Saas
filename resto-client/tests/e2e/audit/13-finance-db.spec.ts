import { randomUUID } from "node:crypto"

import { expect, test } from "@playwright/test"

import {
  STORE,
  createGuestOrder,
  db,
  e2eOrg,
  getMenuItem,
  openAdmin,
  unique,
} from "./helpers"

test.describe("Finance, reporting and database integrity", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("finance and reports render live data and accept range presets", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })

    await openAdmin(page)
    await page.goto(STORE + "/admin/finance")
    await expect(page.getByRole("heading", { name: "Finance", level: 2 })).toBeVisible()
    for (const label of ["Gross sales", "Net collected", "Tax", "Tips"]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible()
    }
    await expect(page.getByText("Payment mix")).toBeVisible()

    const [sevenDays] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "GET" &&
          response.url().includes("/api/v1/admin/finance/summary"),
      ),
      page.getByRole("button", { name: "7 days", exact: true }).click(),
    ])
    expect(sevenDays.status()).toBe(200)
    await expect(page.getByText(/^Range:/)).toBeVisible()

    await page.goto(STORE + "/admin/reports")
    await expect(page.getByRole("heading", { name: "Reports", level: 2 })).toBeVisible()
    for (const label of ["Gross sales", "Net collected", "Orders", "Average order"]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible()
    }
    await expect(page.getByText("Daily sales")).toBeVisible()
    await expect(page.getByText("Top menu items")).toBeVisible()
    await expect(page.getByText("E2E Curry").first()).toBeVisible({ timeout: 15_000 })

    const [thirtyDays] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "GET" &&
          response.url().includes("/api/v1/admin/reports/sales"),
      ),
      page.getByRole("button", { name: "30 days", exact: true }).click(),
    ])
    expect(thirtyDays.status()).toBe(200)

    // Invalid ranges are rejected by the API.
    const invalid = await page.request.get(
      STORE +
        "/api/v1/admin/reports/sales?from=2026-12-01T00:00:00.000Z&to=2026-01-01T00:00:00.000Z",
    )
    expect(invalid.status()).toBe(400)
    const invalidBody = (await invalid.json()) as { error: { code: string } }
    expect(invalidBody.error.code).toBe("VALIDATION_ERROR")
  })

  test("admin audit-log API is filterable and forbidden to non-admins", async ({ page }) => {
    const org = await e2eOrg()
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    await db.order.update({
      where: { id: order.id },
      data: { status: "accepted", acceptedAt: new Date() },
    })
    await db.auditLog.create({
      data: {
        organizationId: org.id,
        actorRole: "Manager",
        action: "order.accepted",
        entityType: "Order",
        entityId: order.id,
        requestId: unique("audit"),
      },
    })

    await openAdmin(page)
    const response = await page.request.get(
      STORE + "/api/v1/admin/audit-logs?limit=10",
    )
    expect(response.status()).toBe(200)
    const body = (await response.json()) as {
      data: { items: Array<{ action: string; requestId: string }> }
    }
    expect(body.data.items.length).toBeGreaterThan(0)
    expect(body.data.items[0]?.requestId).toBeTruthy()

    const filtered = await page.request.get(
      STORE + "/api/v1/admin/audit-logs?action=order.accepted&limit=20",
    )
    expect(filtered.status()).toBe(200)
    const filteredBody = (await filtered.json()) as {
      data: { items: Array<{ action: string }> }
    }
    expect(filteredBody.data.items.length).toBeGreaterThan(0)
    for (const row of filteredBody.data.items) {
      expect(row.action).toBe("order.accepted")
    }

    await page.context().clearCookies()
    const unauth = await page.request.get(STORE + "/api/v1/admin/audit-logs")
    expect(unauth.status()).toBe(401)
  })

  test("admin refund endpoint refunds captured payments and caps over-refunds", async ({
    page,
  }) => {
    await openAdmin(page)
    const org = await e2eOrg()
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const reference = unique("PAY-REFUND").toUpperCase()
    const payment = await db.payment.create({
      data: {
        organizationId: org.id,
        orderId: order.id,
        type: "payment",
        method: "wallet",
        amountMinor: order.totalMinor,
        status: "captured",
        reference,
      },
    })
    await db.order.update({ where: { id: order.id }, data: { paymentStatus: "paid" } })

    const partial = await page.request.post(
      STORE + "/api/v1/admin/payments/" + payment.id + "/refund",
      {
        headers: {
          "Idempotency-Key": randomUUID(),
          Origin: STORE,
          "x-forwarded-for": "10.99.0.10",
        },
        data: { amountMinor: 500, reason: "Audit partial refund" },
      },
    )
    expect(partial.status()).toBe(200)
    const partialBody = (await partial.json()) as {
      data: { payment: { type: string; amountMinor: number }; order?: { paymentStatus?: string } }
    }
    expect(partialBody.data.payment.type).toBe("refund")
    expect(partialBody.data.payment.amountMinor).toBe(500)

    const refundRow = await db.payment.findFirst({
      where: { orderId: order.id, type: "refund" },
    })
    expect(refundRow?.amountMinor).toBe(500)
    expect(refundRow?.parentPaymentId).toBe(payment.id)
    const updatedOrder = await db.order.findUnique({ where: { id: order.id } })
    expect(updatedOrder?.paymentStatus).toBe("partial")

    const overRefund = await page.request.post(
      STORE + "/api/v1/admin/payments/" + payment.id + "/refund",
      {
        headers: {
          "Idempotency-Key": randomUUID(),
          Origin: STORE,
          "x-forwarded-for": "10.99.0.11",
        },
        data: { amountMinor: 1_000, reason: "Too much" },
      },
    )
    expect(overRefund.status()).toBe(400)
    const overBody = (await overRefund.json()) as { error: { code: string } }
    expect(overBody.error.code).toBe("VALIDATION_ERROR")

    const audit = await db.auditLog.findFirst({
      where: { action: "payment.refunded", entityId: refundRow!.id },
    })
    expect(audit).not.toBeNull()
  })

  test("database invariants hold for the tenant", async () => {
    const org = await e2eOrg()

    const orders = await db.order.findMany({
      where: { organizationId: org.id },
      include: { items: true, payments: true },
    })
    expect(orders.length).toBeGreaterThan(0)

    for (const order of orders) {
      if (order.items.length > 0) {
        expect(order.subtotalMinor, order.publicReference).toBe(
          order.items.reduce((sum, line) => sum + line.lineSubtotalMinor, 0),
        )
      }
      expect(order.totalMinor, order.publicReference).toBe(
        order.subtotalMinor +
          order.taxMinor +
          order.serviceChargeMinor +
          order.tipMinor -
          order.discountMinor,
      )
      if (order.guestTokenHash) {
        expect(order.guestTokenHash).toMatch(/^[a-f0-9]{64}$/)
      }
      for (const line of order.items) {
        expect(line.lineTotalMinor, order.publicReference).toBe(
          line.unitPriceMinor * line.quantity + line.lineTaxMinor,
        )
        expect(line.organizationId).toBe(order.organizationId)
      }
      for (const payment of order.payments) {
        expect(payment.organizationId).toBe(order.organizationId)
      }
    }

    const tables = await db.table.findMany({
      where: { organizationId: org.id },
      include: { sessions: { where: { status: "open" } } },
    })
    for (const table of tables) {
      expect(table.sessions.length, table.label).toBeLessThanOrEqual(1)
    }

    const duplicateKeys = await db.idempotencyKey.groupBy({
      by: ["organizationId", "key", "route"],
      where: { organizationId: org.id },
      _count: { _all: true },
      having: { key: { _count: { gt: 1 } } },
    })
    expect(duplicateKeys).toEqual([])

    const audits = await db.auditLog.findMany({
      where: { organizationId: org.id },
      select: { action: true, entityType: true, entityId: true, requestId: true, actorRole: true },
    })
    expect(audits.length).toBeGreaterThan(0)
    for (const row of audits) {
      expect(row.action.length).toBeGreaterThan(0)
      expect(row.entityType.length).toBeGreaterThan(0)
      expect(row.entityId.length).toBeGreaterThan(0)
      expect(row.requestId.length).toBeGreaterThan(0)
      expect(row.actorRole.length).toBeGreaterThan(0)
    }

    const events = await db.domainEvent.findMany({
      where: { organizationId: org.id },
      select: { type: true, aggregateType: true, aggregateId: true, payload: true },
    })
    expect(events.length).toBeGreaterThan(0)
    for (const event of events) {
      expect(event.type.length).toBeGreaterThan(0)
      expect(event.aggregateType.length).toBeGreaterThan(0)
      expect(event.aggregateId.length).toBeGreaterThan(0)
      expect(event.payload).not.toBeNull()
    }

    const menuItems = await db.menuItem.findMany({
      where: { organizationId: org.id },
    })
    for (const item of menuItems) {
      expect(item.priceMinor).toBeGreaterThanOrEqual(0)
      expect(Number.isInteger(item.priceMinor)).toBe(true)
    }

    const openSessions = await db.tableSession.count({
      where: { organizationId: org.id, status: "open" },
    })
    console.log(
      "DB_AUDIT " +
        JSON.stringify({
          organization: org.slug,
          users: await db.user.count(),
          members: await db.member.count({ where: { organizationId: org.id } }),
          orders: orders.length,
          orderItems: orders.reduce((sum, order) => sum + order.items.length, 0),
          payments: await db.payment.count({ where: { organizationId: org.id } }),
          serviceRequests: await db.serviceRequest.count({ where: { organizationId: org.id } }),
          auditLogs: audits.length,
          domainEvents: events.length,
          menuItems: menuItems.length,
          tables: tables.length,
          openSessions,
        }),
    )
  })
})
