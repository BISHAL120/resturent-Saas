import { randomUUID } from "node:crypto"

import { expect, test } from "@playwright/test"

import {
  STORE,
  createGuestOrder,
  db,
  e2eOrg,
  getMenuItem,
  openWaiter,
  signIn,
  unique,
  WAITER,
} from "./helpers"

test.describe("Waiter panel", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("waiter seats a table, sends an order, takes payment and clears the table", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const table = await db.table.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        label: unique("Waiter Table"),
        zone: "Main",
        seats: 4,
        status: "free",
        updatedAt: new Date(),
      },
    })
    const item = await getMenuItem("E2E Curry")

    await openWaiter(page)
    const tableLink = page.getByRole("link", { name: new RegExp(table.label) })
    await expect(tableLink).toBeVisible()
    await tableLink.click()
    await expect(page.getByRole("heading", { name: table.label, level: 1 })).toBeVisible()

    await page.locator("#guestCount").fill("3")
    const [seated] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/seat"),
      ),
      page.getByRole("button", { name: "Seat table" }).click(),
    ])
    expect(seated.status()).toBe(201)
    await expect(page.getByRole("heading", { name: "Menu", level: 2 })).toBeVisible({ timeout: 15_000 })

    const session = await db.tableSession.findFirst({
      where: { tableId: table.id, status: "open" },
    })
    expect(session?.guestCount).toBe(3)

    await page.getByRole("button", { name: /Mains/ }).click()
    await page.getByRole("button", { name: "Add one E2E Curry" }).click()
    await page.getByRole("button", { name: "Add one E2E Curry" }).click()
    await expect(page.getByText("2 items").first()).toBeVisible()

    const [orderResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/v1/waiter/orders"),
      ),
      page.getByRole("button", { name: "Send order to kitchen" }).click(),
    ])
    expect(orderResponse.status()).toBe(201)
    const body = (await orderResponse.json()) as {
      data: { publicReference: string; totalMinor: number }
    }

    await expect(page.getByText(body.data.publicReference)).toBeVisible()
    const order = await db.order.findFirst({
      where: { publicReference: body.data.publicReference },
      include: { items: true },
    })
    expect(order?.status).toBe("submitted")
    expect(order?.channel).toBe("dine_in")
    expect(order?.tableSessionId).toBe(session!.id)
    expect(order?.subtotalMinor).toBe(item.priceMinor * 2)
    expect(order?.items[0]?.quantity).toBe(2)
    expect(order?.items[0]?.status).toBe("pending")
    const idempotency = await db.idempotencyKey.findFirst({
      where: { organizationId: org.id, route: "POST /api/v1/waiter/orders" },
      orderBy: { createdAt: "desc" },
    })
    expect(idempotency).not.toBeNull()

    // Full payment via card.
    const [paymentResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().includes("/payments"),
      ),
      page.getByRole("button", { name: /^Pay \$/ }).click(),
    ])
    expect(paymentResponse.status()).toBe(201)
    await expect(page.getByText("$24.00 paid")).toBeVisible({ timeout: 10_000 })

    await expect
      .poll(async () => (await db.order.findUnique({ where: { id: order!.id } }))?.paymentStatus)
      .toBe("paid")
    const payment = await db.payment.findFirst({
      where: { orderId: order!.id, type: "payment" },
    })
    expect(payment?.method).toBe("card")
    expect(payment?.amountMinor).toBe(item.priceMinor * 2)
    expect(payment?.status).toBe("captured")

    // Clearing the table closes the session but leaves the order intact.
    await page.getByRole("button", { name: "Clear table" }).click()
    const [cleared] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && response.url().endsWith("/clear"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Clear table" }).click(),
    ])
    expect(cleared.status()).toBe(200)
    await expect(page.getByText("Seat guests")).toBeVisible({ timeout: 10_000 })

    const closed = await db.tableSession.findUnique({ where: { id: session!.id } })
    expect(closed?.status).toBe("closed")
    const free = await db.table.findUnique({ where: { id: table.id } })
    expect(free?.status).toBe("free")
    const unchanged = await db.order.findUnique({ where: { id: order!.id } })
    expect(unchanged?.status).toBe("submitted")
    expect(unchanged?.paymentStatus).toBe("paid")
  })

  test("waiter menu hides sold-out items", async ({ page }) => {
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const table = await db.table.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        label: unique("Soldout Table"),
        zone: "Main",
        seats: 2,
        status: "free",
        updatedAt: new Date(),
      },
    })
    const curry = await getMenuItem("E2E Curry")

    try {
      await db.menuItem.update({ where: { id: curry.id }, data: { available: false } })
      await openWaiter(page)
      await page.getByRole("link", { name: new RegExp(table.label) }).click()
      await page.locator("#guestCount").fill("2")
      await page.getByRole("button", { name: "Seat table" }).click()
      await expect(page.getByRole("heading", { name: "Menu", level: 2 })).toBeVisible({
        timeout: 15_000,
      })
      await expect(page.getByText("E2E Curry")).toHaveCount(0)
      await expect(page.getByRole("button", { name: /Mains/ })).toHaveCount(0)
    } finally {
      await db.menuItem.update({ where: { id: curry.id }, data: { available: true } })
    }
  })

  test("waiter guest-call queue acknowledges and resolves requests", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order, trackingToken } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const note = unique("waiter-call-note")
    const call = await page.request.post(
      STORE + "/api/v1/storefront/orders/" + order.publicReference + "/service-requests",
      {
        headers: {
          Origin: STORE,
          "x-order-token": trackingToken,
          "x-forwarded-for": "10.77.0.10",
        },
        data: { type: "cutlery", note },
      },
    )
    expect(call.status()).toBe(201)

    await openWaiter(page)
    await page.getByRole("link", { name: "Requests" }).click()
    await page.waitForURL(/\/waiter\/requests$/, { timeout: 30_000 })
    await expect(page.getByRole("heading", { name: "Guest calls" })).toBeVisible({
      timeout: 30_000,
    })
    const callCard = page.locator("article").filter({ hasText: note })
    await expect(callCard.getByText("cutlery", { exact: true })).toBeVisible()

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

  test("partial payments update the balance and are idempotent", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    await signIn(page, WAITER)

    const url = STORE + "/api/v1/waiter/orders/" + order.id + "/payments"
    const key = randomUUID()
    const firstAmount = Math.floor(order.totalMinor / 2)
    const secondAmount = order.totalMinor - firstAmount
    const headers = {
      "Idempotency-Key": key,
      Origin: STORE,
      "x-forwarded-for": "10.77.0.30",
    }

    const first = await page.request.post(url, {
      headers,
      data: { method: "cash", amountMinor: firstAmount },
    })
    expect(first.status()).toBe(201)
    const firstBody = (await first.json()) as {
      data: {
        payment: { id: string; amountMinor: number };
        balance: { balanceMinor: number; paidMinor: number }
      }
    }
    expect(firstBody.data.payment.amountMinor).toBe(firstAmount)
    expect(firstBody.data.balance.balanceMinor).toBe(secondAmount)

    const replay = await page.request.post(url, {
      headers,
      data: { method: "cash", amountMinor: firstAmount },
    })
    expect(replay.status()).toBe(201)
    const replayBody = (await replay.json()) as { data: { payment: { id: string } } }
    expect(replayBody.data.payment.id).toBe(firstBody.data.payment.id)

    const conflict = await page.request.post(url, {
      headers,
      data: { method: "cash", amountMinor: Math.max(1, firstAmount - 1) },
    })
    expect(conflict.status()).toBe(409)
    const conflictBody = (await conflict.json()) as { error: { code: string } }
    expect(conflictBody.error.code).toBe("IDEMPOTENCY_CONFLICT")

    const payments = await db.payment.findMany({
      where: { orderId: order.id, type: "payment" },
    })
    expect(payments).toHaveLength(1)
    expect((await db.order.findUnique({ where: { id: order.id } }))?.paymentStatus).toBe(
      "partial",
    )

    const remaining = await page.request.get(url)
    expect(remaining.status()).toBe(200)
    const remainingBody = (await remaining.json()) as {
      data: { balanceMinor: number; paidMinor: number }
    }
    expect(remainingBody.data.balanceMinor).toBe(secondAmount)

    const second = await page.request.post(url, {
      headers: {
        ...headers,
        "Idempotency-Key": randomUUID(),
        "x-forwarded-for": "10.77.0.31",
      },
      data: { method: "card", amountMinor: secondAmount },
    })
    expect(second.status()).toBe(201)
    await expect
      .poll(async () => (await db.order.findUnique({ where: { id: order.id } }))?.paymentStatus)
      .toBe("paid")
  })

  test("waiter sign-out returns to the tenant login", async ({ page }) => {
    await signIn(page, WAITER)
    await page.goto(STORE + "/waiter")
    await page.getByRole("button", { name: "Sign out" }).click()
    await page.waitForURL(/\/login$/, { timeout: 20_000 })
    await expect(page.getByRole("heading", { name: "Staff Login" })).toBeVisible()
  })
})
