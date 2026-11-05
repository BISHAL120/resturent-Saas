import { expect, test } from "@playwright/test"

import {
  STORE,
  createGuestOrder,
  db,
  e2eOrg,
  getMenuItem,
  openKitchen,
  openManager,
  openWaiter,
  signIn,
  unique,
} from "./helpers"

test.describe("Kitchen and end-to-end order lifecycle", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("guest → manager accept → kitchen start/ready → waiter serve/pay → completed", async ({
    browser,
  }) => {
    test.setTimeout(180_000)
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const table = await db.table.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        label: unique("Flow Table"),
        zone: "Main",
        seats: 2,
        status: "free",
        updatedAt: new Date(),
      },
    })
    const curry = await getMenuItem("E2E Curry")

    // A dedicated recipe proves stock is deducted on accept and returned on cancel.
    const ingredient = await db.ingredient.create({
      data: {
        organizationId: org.id,
        name: unique("Flow Rice"),
        sku: unique("FLOW").toUpperCase(),
        unit: "g",
        reorderLevel: 10,
        quantity: 100,
        updatedAt: new Date(),
      },
    })
    await db.recipeLine.create({
      data: {
        organizationId: org.id,
        menuItemId: curry.id,
        ingredientId: ingredient.id,
        quantity: 2,
      },
    })

    const guestContext = await browser.newContext()
    const managerContext = await browser.newContext()
    const kitchenContext = await browser.newContext()
    const waiterContext = await browser.newContext()
    const guestPage = await guestContext.newPage()
    const managerPage = await managerContext.newPage()
    const kitchenPage = await kitchenContext.newPage()
    const waiterPage = await waiterContext.newPage()

    try {
      // 1. Guest places a dine-in order at the table.
      await guestPage.goto(STORE + "/?table=" + table.id)
      await guestPage.getByRole("button", { name: /Mains/ }).click()
      await guestPage
        .locator("article")
        .filter({ hasText: "E2E Curry" })
        .getByRole("button", { name: "Add" })
        .click()
      await guestPage.getByRole("link", { name: /Cart · 1/ }).click()
      await guestPage.getByRole("link", { name: "Go to checkout" }).click()
      await guestPage.getByLabel("Name (optional)").fill("Flow Guest")
      await guestPage.getByRole("button", { name: "Place order" }).click()
      await guestPage.waitForURL(/\/orders\/ORD-/, { timeout: 30_000 })
      const reference = guestPage.url().split("/orders/")[1]!
      await expect(guestPage.getByRole("heading", { name: "Order " + reference })).toBeVisible()

      const placed = await db.order.findFirst({
        where: { publicReference: reference },
        include: { items: true },
      })
      expect(placed?.status).toBe("submitted")
      expect(placed?.tableSessionId).toBeTruthy()

      // 2. Manager accepts it from the live queue.
      await openManager(managerPage)
      await managerPage.goto(STORE + "/manager/orders")
      const managerCard = managerPage.locator("article").filter({ hasText: reference })
      const [accepted] = await Promise.all([
        managerPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/accept"),
        ),
        managerCard.getByRole("button", { name: "Accept" }).click(),
      ])
      expect(accepted.status()).toBe(200)
      await expect
        .poll(async () => (await db.order.findFirst({ where: { publicReference: reference } }))?.status)
        .toBe("accepted")
      expect(
        (await db.ingredient.findUnique({ where: { id: ingredient.id } }))?.quantity,
      ).toBe(98)
      const usage = await db.stockMovement.findFirst({
        where: { orderId: placed!.id, type: "usage" },
      })
      expect(usage?.delta).toBe(-2)

      // 3. Kitchen starts and completes the item.
      await openKitchen(kitchenPage)
      const ticket = kitchenPage.locator("article").filter({ hasText: reference })
      await expect(ticket).toBeVisible({ timeout: 20_000 })
      await expect(ticket.getByText(table.label)).toBeVisible()

      const [started] = await Promise.all([
        kitchenPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/start"),
        ),
        ticket.getByRole("button", { name: "Start" }).click(),
      ])
      expect(started.status()).toBe(200)
      await expect
        .poll(async () => {
          const item = await db.orderItem.findFirst({ where: { orderId: placed!.id } })
          return item?.status
        })
        .toBe("preparing")

      const [ready] = await Promise.all([
        kitchenPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/ready"),
        ),
        ticket.getByRole("button", { name: "Ready" }).click(),
      ])
      expect(ready.status()).toBe(200)
      await expect
        .poll(async () => {
          const item = await db.orderItem.findFirst({ where: { orderId: placed!.id } })
          return item?.status
        })
        .toBe("ready")
      await expect
        .poll(async () => (await db.order.findFirst({ where: { publicReference: reference } }))?.status)
        .toBe("ready")
      await expect(kitchenPage.getByText(reference)).toBeVisible()

      // 4. Waiter serves the ready item and takes payment.
      await openWaiter(waiterPage)
      await waiterPage.goto(STORE + "/waiter/table/" + table.id)
      await expect(waiterPage.getByRole("heading", { name: table.label, level: 1 })).toBeVisible()
      const orderCard = waiterPage.locator("article").filter({ hasText: reference })
      await expect(orderCard).toBeVisible()

      const [served] = await Promise.all([
        waiterPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/serve"),
        ),
        orderCard.getByRole("button", { name: "Serve" }).click(),
      ])
      expect(served.status()).toBe(200)
      await expect
        .poll(async () => (await db.order.findFirst({ where: { publicReference: reference } }))?.status)
        .toBe("served")

      const [paid] = await Promise.all([
        waiterPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" &&
            response.url().includes("/payments"),
        ),
        orderCard.getByRole("button", { name: /^Pay \$/ }).click(),
      ])
      expect(paid.status()).toBe(201)
      await expect
        .poll(async () => (await db.order.findFirst({ where: { publicReference: reference } }))?.status)
        .toBe("completed")

      const completed = await db.order.findUnique({
        where: { id: placed!.id },
        include: { items: true, payments: true },
      })
      expect(completed?.paymentStatus).toBe("paid")
      expect(completed?.completedAt).not.toBeNull()
      expect(completed?.servedAt).not.toBeNull()
      expect(completed?.acceptedAt).not.toBeNull()
      expect(completed?.readyAt).not.toBeNull()
      expect(completed?.items[0]?.startedAt).not.toBeNull()
      expect(completed?.items[0]?.readyAt).not.toBeNull()
      expect(completed?.items[0]?.servedAt).not.toBeNull()
      expect(completed?.items[0]?.status).toBe("served")
      expect(completed?.payments[0]?.status).toBe("captured")

      // 5. The guest sees the completed timeline.
      await guestPage.reload()
      await expect(guestPage.getByText(/✓ Completed/)).toBeVisible()
      await expect(guestPage.getByText("completed", { exact: true }).first()).toBeVisible()

      // 6. A second order is accepted then cancelled: stock is deducted and
      // returned exactly once, and a second cancel is rejected.
      const second = await createGuestOrder(managerPage.request, {
        items: [{ menuItemId: curry.id, quantity: 1 }],
        tableId: table.id,
      })
      await managerPage.goto(STORE + "/manager/orders")
      const secondCard = managerPage.locator("article").filter({ hasText: second.order.publicReference })
      await Promise.all([
        managerPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/accept"),
        ),
        secondCard.getByRole("button", { name: "Accept" }).click(),
      ])
      await expect
        .poll(async () => (await db.ingredient.findUnique({ where: { id: ingredient.id } }))?.quantity)
        .toBe(96)

      await secondCard.getByRole("button", { name: "Cancel" }).click()
      await managerPage.getByRole("dialog").getByLabel("Reason").fill("Guest left")
      await Promise.all([
        managerPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/cancel"),
        ),
        managerPage.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click(),
      ])
      await expect
        .poll(async () => (await db.ingredient.findUnique({ where: { id: ingredient.id } }))?.quantity)
        .toBe(98)
      await expect
        .poll(async () => (await db.order.findUnique({ where: { id: second.order.id } }))?.status)
        .toBe("cancelled")

      const doubleCancel = await managerPage.request.post(
        STORE + "/api/v1/manager/orders/" + second.order.id + "/cancel",
        {
          headers: { Origin: STORE, "x-forwarded-for": "10.88.0.10" },
          data: { reason: "Again" },
        },
      )
      expect(doubleCancel.status()).toBe(409)
      const returns = await db.stockMovement.findMany({
        where: { orderId: second.order.id, type: "returned", ingredientId: ingredient.id },
      })
      expect(returns).toHaveLength(1)
      expect(returns[0]?.delta).toBe(2)
      expect(
        (await db.ingredient.findUnique({ where: { id: ingredient.id } }))?.quantity,
      ).toBe(98)

      // 7. Audit and domain-event outbox rows exist for the lifecycle.
      const actions = await db.auditLog.findMany({
        where: {
          organizationId: org.id,
          action: {
            in: ["order.created", "order.accepted", "order.item.served", "payment.captured"],
          },
          createdAt: { gte: new Date(Date.now() - 10 * 60_000) },
        },
        select: { action: true },
      })
      const names = actions.map((row) => row.action)
      expect(names).toEqual(
        expect.arrayContaining(["order.accepted", "order.item.served", "payment.captured"]),
      )
      const events = await db.domainEvent.findMany({
        where: { aggregateType: "Order", aggregateId: placed!.id },
        select: { type: true },
      })
      expect(events.length).toBeGreaterThan(0)

      // 8. Waiter clears the table after service.
      await waiterPage.reload()
      await waiterPage.getByRole("button", { name: "Clear table" }).click()
      await Promise.all([
        waiterPage.waitForResponse(
          (response) =>
            response.request().method() === "POST" && response.url().endsWith("/clear"),
        ),
        waiterPage.getByRole("dialog").getByRole("button", { name: "Clear table" }).click(),
      ])
      await expect
        .poll(async () => {
          const row = await db.tableSession.findUnique({ where: { id: placed!.tableSessionId! } })
          return row?.status
        })
        .toBe("closed")
    } finally {
      await Promise.all([
        guestContext.close(),
        managerContext.close(),
        kitchenContext.close(),
        waiterContext.close(),
      ])
    }
  })

  test("kitchen only shows accepted/preparing orders and requires the Kitchen role", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })

    await signIn(page, "e2e-kitchen@e2e.test")
    await page.goto(STORE + "/kitchen")
    await expect(page.getByRole("heading", { name: "Kitchen display" })).toBeVisible()
    // A submitted order is not yet a kitchen ticket.
    await expect(page.getByText(order.publicReference)).toHaveCount(0)

    await db.order.update({
      where: { id: order.id },
      data: { status: "accepted", acceptedAt: new Date() },
    })
    await page.reload()
    await expect(page.getByText(order.publicReference)).toBeVisible({ timeout: 15_000 })

    await page.goto(STORE + "/admin")
    await expect(page).toHaveURL(/\/kitchen$/)
  })
})
