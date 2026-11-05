import { expect, test } from "@playwright/test"

import { STORE, createGuestOrder, db, getMenuItem, openAdmin, unique } from "./helpers"

test.describe("Admin orders, KDS and service requests", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("admin orders list, detail, filters and cancellation are backed by the database", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 2 }],
      guestName: "Cancelled Guest",
    })

    await openAdmin(page)
    await page.goto(STORE + "/admin/orders")
    await expect(page.getByRole("heading", { name: "Orders", exact: true })).toBeVisible()

    for (const filter of [
      "All",
      "New",
      "Accepted",
      "Preparing",
      "Ready",
      "Served",
      "Completed",
      "Cancelled",
    ]) {
      await expect(page.getByRole("button", { name: filter, exact: true })).toBeVisible()
    }

    await page.getByRole("button", { name: "New", exact: true }).click()
    const link = page.getByRole("link", { name: order.publicReference })
    await expect(link).toBeVisible()
    await link.click()

    await expect(page.getByRole("heading", { name: order.publicReference })).toBeVisible()
    await expect(page.getByText("submitted").first()).toBeVisible()
    await expect(page.getByText("unpaid").first()).toBeVisible()
    await expect(page.getByText(/2×\s*E2E Curry/)).toBeVisible()
    await expect(page.getByText("$24.00").first()).toBeVisible()

    await page.getByRole("button", { name: "Cancel order" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByRole("heading", { name: "Cancel this order?" })).toBeVisible()
    await dialog.getByLabel("Reason").fill("Guest changed their mind")
    await dialog.getByRole("button", { name: "Cancel order" }).click()
    await expect(page.getByText(/Cancelled: Guest changed their mind/)).toBeVisible({
      timeout: 10_000,
    })

    await expect
      .poll(async () => {
        const current = await db.order.findUnique({ where: { id: order.id } })
        return current?.status
      })
      .toBe("cancelled")
    const stored = await db.order.findUnique({
      where: { id: order.id },
      include: { items: true },
    })
    expect(stored?.cancelReason).toBe("Guest changed their mind")
    expect(stored?.cancelledAt).not.toBeNull()
    expect(stored?.items.every((line) => line.status === "cancelled")).toBe(true)
    const audit = await db.auditLog.findFirst({
      where: { entityType: "Order", entityId: order.id, action: "order.cancelled" },
    })
    expect(audit).not.toBeNull()
  })

  test("admin KDS monitor shows open tickets per station but no transition controls", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    await db.order.update({
      where: { id: order.id },
      data: { status: "accepted", acceptedAt: new Date() },
    })

    await openAdmin(page)
    await page.goto(STORE + "/admin/kds")
    await expect(page.getByRole("heading", { name: "Kitchen display", level: 1 })).toBeVisible()
    await expect(page.getByText(/Monitor only/)).toBeVisible()
    await expect(page.getByText(order.publicReference)).toBeVisible()
    await expect(page.getByText("Grill", { exact: true })).toBeVisible()
    await expect(page.getByText("1 open item")).toBeVisible()
    await expect(page.getByRole("button", { name: "Start" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Ready" })).toHaveCount(0)
  })

  test("admin service queue acknowledges and resolves a guest call", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order, trackingToken } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const note = unique("admin-queue-note")
    const created = await page.request.post(
      STORE + "/api/v1/storefront/orders/" + order.publicReference + "/service-requests",
      {
        headers: {
          Origin: STORE,
          "x-order-token": trackingToken,
          "x-forwarded-for": "10.55.0.10",
        },
        data: { type: "water", note },
      },
    )
    expect(created.status()).toBe(201)

    await openAdmin(page)
    await page.goto(STORE + "/admin/service-requests")
    await expect(page.getByRole("heading", { name: "Guest service" })).toBeVisible()
    const callCard = page.locator("article").filter({ hasText: note })
    await expect(callCard).toBeVisible()
    await expect(callCard.getByText("water", { exact: true })).toBeVisible()

    const [acknowledgedResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/acknowledge"),
      ),
      callCard.getByRole("button", { name: "Acknowledge", exact: true }).click(),
    ])
    expect(acknowledgedResponse.status()).toBe(200)
    await page.getByRole("button", { name: "Acknowledged", exact: true }).click()
    const acknowledgedCard = page.locator("article").filter({ hasText: note })
    await expect(acknowledgedCard.getByText("acknowledged", { exact: true })).toBeVisible({
      timeout: 10_000,
    })

    const [resolvedResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/resolve"),
      ),
      acknowledgedCard.getByRole("button", { name: "Resolve", exact: true }).click(),
    ])
    expect(resolvedResponse.status()).toBe(200)
    await page.getByRole("button", { name: "Resolved", exact: true }).click()
    await expect(page.locator("article").filter({ hasText: note })).toBeVisible({
      timeout: 10_000,
    })

    await expect
      .poll(async () => {
        const current = await db.serviceRequest.findFirst({ where: { orderId: order.id } })
        return current?.status
      })
      .toBe("resolved")

    const request = await db.serviceRequest.findFirst({
      where: { orderId: order.id },
    })
    expect(request?.status).toBe("resolved")
    expect(request?.acknowledgedAt).not.toBeNull()
    expect(request?.resolvedAt).not.toBeNull()

    await page.getByRole("button", { name: "Resolved", exact: true }).click()
    await expect(page.getByText("water", { exact: true })).toBeVisible()
  })
})
