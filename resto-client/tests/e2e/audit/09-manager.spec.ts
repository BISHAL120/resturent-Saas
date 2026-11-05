import { expect, test } from "@playwright/test"

import {
  STORE,
  createGuestOrder,
  db,
  e2eOrg,
  getMenuItem,
  openManager,
  unique,
} from "./helpers"

test.describe("Manager panel", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("overview, navigation and live service data load", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })

    await openManager(page)
    await expect(page.getByRole("heading", { name: "Service overview" })).toBeVisible()
    for (const label of [
      "Open orders",
      "Awaiting acceptance",
      "Open guest calls",
      "Occupied tables",
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible()
    }
    await expect(page.getByText(order.publicReference)).toBeVisible()
    await expect(page.getByRole("link", { name: "Open live orders" })).toBeVisible()

    for (const label of [
      "Overview",
      "Live orders",
      "Floor",
      "Guest calls",
      "Payments",
      "Availability",
      "Service controls",
      "Activity log",
    ]) {
      await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible()
    }

    await page.getByRole("link", { name: "Open live orders" }).click()
    await expect(page).toHaveURL(/\/manager\/orders$/)
  })

  test("manager accepts a submitted order and cancels another with a reason", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const first = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const second = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 2 }],
    })

    await openManager(page)
    await page.goto(STORE + "/manager/orders")
    await expect(page.getByRole("heading", { name: "Orders", level: 2 })).toBeVisible()

    const firstCard = page.locator("article").filter({ hasText: first.order.publicReference })
    const [accepted] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/accept"),
      ),
      firstCard.getByRole("button", { name: "Accept" }).click(),
    ])
    expect(accepted.status()).toBe(200)
    await expect
      .poll(async () => (await db.order.findUnique({ where: { id: first.order.id } }))?.status)
      .toBe("accepted")

    const secondCard = page.locator("article").filter({ hasText: second.order.publicReference })
    await secondCard.getByRole("button", { name: "Cancel" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByRole("heading", { name: "Cancel this order?" })).toBeVisible()
    await dialog.getByLabel("Reason").fill("Kitchen is out of ingredients")
    const [cancelled] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/cancel"),
      ),
      dialog.getByRole("button", { name: "Cancel order" }).click(),
    ])
    expect(cancelled.status()).toBe(200)
    await expect
      .poll(async () => (await db.order.findUnique({ where: { id: second.order.id } }))?.status)
      .toBe("cancelled")

    // Order detail is reachable by URL and shows the same audited action.
    await page.goto(STORE + "/manager/orders/" + first.order.id)
    await expect(page.getByRole("heading", { name: first.order.publicReference })).toBeVisible()
    await expect(page.getByText(/1×\s*E2E Curry/)).toBeVisible()
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible()

    const audit = await db.auditLog.findFirst({
      where: { entityType: "Order", entityId: first.order.id, action: "order.accepted" },
    })
    expect(audit).not.toBeNull()
  })

  test("manager clears a seated table and the session closes", async ({ page }) => {
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const table = await db.table.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        label: unique("Manager Table"),
        zone: "Main",
        seats: 4,
        status: "free",
        updatedAt: new Date(),
      },
    })
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
      tableId: table.id,
    })

    await openManager(page)
    await page.goto(STORE + "/manager/floor")
    await expect(page.getByRole("heading", { name: "Floor", level: 2 })).toBeVisible()
    const card = page.locator("article").filter({ hasText: table.label })
    await expect(card).toBeVisible()
    await expect(card.getByText(/1 guest/)).toBeVisible()

    await card.getByRole("button", { name: "Clear table" }).click()
    const [cleared] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/clear"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Clear table" }).click(),
    ])
    expect(cleared.status()).toBe(200)
    await expect(card.getByText("No open session")).toBeVisible({ timeout: 10_000 })

    const session = await db.tableSession.findUnique({
      where: { id: order.tableSessionId ?? "" },
    })
    expect(session?.status).toBe("closed")
    expect(session?.closedAt).not.toBeNull()
    const updated = await db.table.findUnique({ where: { id: table.id } })
    expect(updated?.status).toBe("free")
  })

  test("manager toggles item availability and it is reflected on the storefront", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")

    await openManager(page)
    await page.goto(STORE + "/manager/menu/availability")
    await expect(page.getByRole("heading", { name: "Availability", level: 2 })).toBeVisible()
    const row = page.locator("li").filter({ hasText: "E2E Curry" })

    const [soldOut] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/manager/menu/items/"),
      ),
      row.getByRole("button", { name: "Sell out" }).click(),
    ])
    expect(soldOut.status()).toBe(200)
    await expect
      .poll(async () => (await db.menuItem.findUnique({ where: { id: item.id } }))?.available)
      .toBe(false)

    await page.goto(STORE + "/")
    await expect(page.getByRole("button", { name: /Mains/ })).toHaveCount(0)

    await page.goto(STORE + "/manager/menu/availability")
    const unavailableRow = page.locator("li").filter({ hasText: "E2E Curry" })
    const [restored] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/manager/menu/items/"),
      ),
      unavailableRow.getByRole("button", { name: "Restore" }).click(),
    ])
    expect(restored.status()).toBe(200)
    await expect
      .poll(async () => (await db.menuItem.findUnique({ where: { id: item.id } }))?.available)
      .toBe(true)
  })

  test("service controls update the branch and pause guest ordering", async ({ page }) => {
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const item = await getMenuItem("E2E Curry")

    await openManager(page)
    await page.goto(STORE + "/manager/operations")
    await expect(page.getByRole("heading", { name: "Service controls", level: 2 })).toBeVisible()
    await expect(page.getByRole("checkbox")).toBeChecked()

    try {
      await page.getByRole("checkbox").uncheck()
      await page.locator("#eta").fill("25")
      await page.locator("#notice").fill("Kitchen closes at 22:30")
      const [saved] = await Promise.all([
        page.waitForResponse(
          (response) =>
            response.request().method() === "PATCH" &&
            response.url().endsWith("/api/v1/manager/operations"),
        ),
        page.getByRole("button", { name: "Save controls" }).click(),
      ])
      expect(saved.status()).toBe(200)
      await expect(page.getByText("Service controls updated.")).toBeVisible()

      const updated = await db.branch.findUnique({ where: { id: branch.id } })
      expect(updated?.acceptingOrders).toBe(false)
      expect(updated?.etaOverrideMinutes).toBe(25)
      expect(updated?.notice).toBe("Kitchen closes at 22:30")

      const rejected = await page.request.post(STORE + "/api/v1/storefront/orders", {
        headers: {
          Origin: STORE,
          "Idempotency-Key": unique("paused"),
          "x-forwarded-for": "10.66.0.10",
        },
        data: { items: [{ menuItemId: item.id, quantity: 1 }] },
      })
      expect(rejected.status()).toBe(409)
      const payload = (await rejected.json()) as { error: { code: string; message: string } }
      expect(payload.error.code).toBe("STATE_CONFLICT")
      expect(payload.error.message).toMatch(/not accepting orders/i)

      await page.reload()
      await page.getByRole("checkbox").check()
      await Promise.all([
        page.waitForResponse(
          (response) =>
            response.request().method() === "PATCH" &&
            response.url().endsWith("/api/v1/manager/operations"),
        ),
        page.getByRole("button", { name: "Save controls" }).click(),
      ])
      await expect
        .poll(async () => (await db.branch.findUnique({ where: { id: branch.id } }))?.acceptingOrders)
        .toBe(true)
    } finally {
      await db.branch.update({
        where: { id: branch.id },
        data: {
          acceptingOrders: true,
          etaOverrideMinutes: null,
          notice: null,
          noticeUntil: null,
        },
      })
    }
  })

  test("manager guest-call queue acknowledges and resolves requests", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order, trackingToken } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const note = unique("manager-call-note")
    const call = await page.request.post(
      STORE + "/api/v1/storefront/orders/" + order.publicReference + "/service-requests",
      {
        headers: {
          Origin: STORE,
          "x-order-token": trackingToken,
          "x-forwarded-for": "10.66.0.20",
        },
        data: { type: "bill", note },
      },
    )
    expect(call.status()).toBe(201)

    await openManager(page)
    await page.goto(STORE + "/manager/service-requests")
    await expect(page.getByRole("heading", { name: "Guest calls", level: 2 })).toBeVisible()
    const callCard = page.locator("article").filter({ hasText: note })
    await expect(callCard.getByText("bill", { exact: true })).toBeVisible()

    await callCard.getByRole("button", { name: "Acknowledge", exact: true }).click()
    await page.getByRole("button", { name: "Acknowledged", exact: true }).click()
    const acknowledgedCard = page.locator("article").filter({ hasText: note })
    await expect(acknowledgedCard.getByText("acknowledged", { exact: true })).toBeVisible({
      timeout: 10_000,
    })
    await acknowledgedCard.getByRole("button", { name: "Resolve", exact: true }).click()
    await expect
      .poll(async () => {
        const request = await db.serviceRequest.findFirst({ where: { orderId: order.id } })
        return request?.status
      })
      .toBe("resolved")
  })

  test("manager payments list shows captured payments", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const reference = unique("PAY-MGR").toUpperCase()
    const org = await e2eOrg()
    await db.payment.create({
      data: {
        organizationId: org.id,
        orderId: order.id,
        type: "payment",
        method: "cash",
        amountMinor: order.totalMinor,
        status: "captured",
        reference,
      },
    })
    await db.order.update({
      where: { id: order.id },
      data: { paymentStatus: "paid" },
    })

    await openManager(page)
    await page.goto(STORE + "/manager/payments")
    await expect(page.getByRole("heading", { name: "Payments", level: 2 })).toBeVisible()
    const row = page.getByRole("row").filter({ hasText: reference })
    await expect(row).toBeVisible()
    await expect(row.getByText("payment")).toBeVisible()
    await expect(row.getByText("cash")).toBeVisible()
  })

  test("manager activity log lists audited actions and supports filtering", async ({ page }) => {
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
        organizationId: (await e2eOrg()).id,
        actorRole: "Manager",
        action: "order.accepted",
        entityType: "Order",
        entityId: order.id,
        requestId: unique("req"),
      },
    })

    await openManager(page)
    await page.goto(STORE + "/manager/operations/activity-log")
    await expect(page.getByRole("heading", { name: "Activity log", level: 2 })).toBeVisible()
    await page.getByLabel("Filter activity by action").fill("order.accepted")
    const [filtered] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "GET" &&
          response.url().includes("/api/v1/manager/activity"),
      ),
      page.getByRole("button", { name: "Filter" }).click(),
    ])
    expect(filtered.status()).toBe(200)
    await expect(page.getByText("order.accepted").first()).toBeVisible()
    await expect(page.getByText("Order").first()).toBeVisible()
    await expect(page.getByText("Manager").first()).toBeVisible()
  })
})
