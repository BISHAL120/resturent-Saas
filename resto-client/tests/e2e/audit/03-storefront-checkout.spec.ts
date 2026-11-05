import { randomUUID } from "node:crypto"

import { expect, test } from "@playwright/test"

import { STORE, createGuestOrder, db, e2eOrg, getMenuItem, unique } from "./helpers"

test.describe("Storefront checkout, tracking and orders", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("guest places a takeaway order, tracks it, saves it on the device and calls staff", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const item = await getMenuItem("E2E Curry")

    await page.goto(STORE + "/")
    await page.getByRole("button", { name: /Mains/ }).click()
    await page
      .locator("article")
      .filter({ hasText: "E2E Curry" })
      .getByRole("button", { name: "Add" })
      .click()
    await page.getByRole("link", { name: /Cart · 1/ }).click()
    await page.getByRole("link", { name: "Go to checkout" }).click()

    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible()
    await expect(page.getByText("Takeaway order.")).toBeVisible()
    await page.getByLabel("Name (optional)").fill("Audit Guest")
    await page.getByLabel("Phone (optional)").fill("+1 555 0100")
    await page.getByLabel("Note for the kitchen (optional)").fill("Extra spicy")
    await page.getByRole("button", { name: "Place order" }).click()

    await page.waitForURL(/\/orders\/ORD-/, { timeout: 30_000 })
    const reference = page.url().split("/orders/")[1]!
    await expect(page.getByRole("heading", { name: "Order " + reference })).toBeVisible()
    await expect(page.getByText("Order placed")).toBeVisible()
    await expect(page.getByText("Takeaway")).toBeVisible()
    await expect(page.getByText(/1×\s*E2E Curry/)).toBeVisible()

    const order = await db.order.findFirst({
      where: { publicReference: reference },
      include: { items: true, payments: true },
    })
    expect(order).not.toBeNull()
    expect(order?.channel).toBe("takeaway")
    expect(order?.status).toBe("submitted")
    expect(order?.guestName).toBe("Audit Guest")
    expect(order?.guestPhone).toBe("+1 555 0100")
    expect(order?.note).toBe("Extra spicy")
    expect(order?.guestTokenHash).toMatch(/^[a-f0-9]{64}$/)
    expect(order?.subtotalMinor).toBe(item.priceMinor)
    expect(order?.totalMinor).toBe(item.priceMinor)
    expect(order?.items[0]?.menuItemId).toBe(item.id)

    const token = await page.evaluate(
      (ref) => {
        const saved = JSON.parse(window.localStorage.getItem("rmp-guest-orders-v1") ?? "[]")
        return saved.find((entry: { reference: string }) => entry.reference === ref)?.token
      },
      reference,
    )
    expect(token).toMatch(/^[a-f0-9]{48}$/)

    await page.getByRole("button", { name: "Water" }).click()
    await expect(page.getByText(/member of staff has been notified \(Water\)/)).toBeVisible()

    const request = await db.serviceRequest.findFirst({
      where: { orderId: order!.id },
      orderBy: { createdAt: "desc" },
    })
    expect(request?.type).toBe("water")
    expect(request?.status).toBe("open")

    await page.goto(STORE + "/orders")
    await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible()
    const savedLink = page.getByRole("link", { name: new RegExp(reference) })
    await expect(savedLink).toBeVisible()
    await savedLink.click()
    await expect(page.getByRole("heading", { name: "Order " + reference })).toBeVisible()

    await page.reload()
    await expect(page.getByRole("heading", { name: "Order " + reference })).toBeVisible()

    // Guest contact details are not persisted into the CRM customer table.
    const customers = await db.customer.count({
      where: { organizationId: order!.organizationId, phone: "+1 555 0100" },
    })
    expect(customers).toBe(0)
  })

  test("tracking requires the device token; a missing or wrong token never reveals an order", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const created = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })

    const wrongToken = await page.request.get(
      STORE + "/api/v1/storefront/orders/" + created.order.publicReference,
      { headers: { "x-order-token": "0".repeat(48) } },
    )
    expect(wrongToken.status()).toBe(404)
    const missingToken = await page.request.get(
      STORE + "/api/v1/storefront/orders/" + created.order.publicReference,
    )
    expect(missingToken.status()).toBe(404)

    await page.goto(STORE + "/orders/" + created.order.publicReference)
    await expect(page.getByText("Order not found on this device")).toBeVisible()
  })

  test("order creation is idempotent and rejects a reused key with a different body", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const key = randomUUID().replace(/-/g, "")
    const body = { items: [{ menuItemId: item.id, quantity: 2 }] }

    const first = await page.request.post(STORE + "/api/v1/storefront/orders", {
      headers: { "Idempotency-Key": key, Origin: STORE, "x-forwarded-for": "10.44.0.1" },
      data: body,
    })
    expect(first.status()).toBe(201)
    const firstPayload = (await first.json()) as {
      data: { order: { publicReference: string }; trackingToken: string }
    }

    const replay = await page.request.post(STORE + "/api/v1/storefront/orders", {
      headers: { "Idempotency-Key": key, Origin: STORE, "x-forwarded-for": "10.44.0.1" },
      data: body,
    })
    expect(replay.status()).toBe(201)
    const replayPayload = (await replay.json()) as {
      data: { order: { publicReference: string }; trackingToken: string }
    }
    expect(replayPayload.data.order.publicReference).toBe(
      firstPayload.data.order.publicReference,
    )
    expect(replayPayload.data.trackingToken).toBe(firstPayload.data.trackingToken)

    const conflict = await page.request.post(STORE + "/api/v1/storefront/orders", {
      headers: { "Idempotency-Key": key, Origin: STORE, "x-forwarded-for": "10.44.0.1" },
      data: { items: [{ menuItemId: item.id, quantity: 1 }] },
    })
    expect(conflict.status()).toBe(409)
    const conflictPayload = (await conflict.json()) as {
      error: { code: string }
    }
    expect(conflictPayload.error.code).toBe("IDEMPOTENCY_CONFLICT")

    const missing = await page.request.post(STORE + "/api/v1/storefront/orders", {
      headers: { Origin: STORE, "x-forwarded-for": "10.44.0.2" },
      data: body,
    })
    expect(missing.status()).toBe(400)
    const missingPayload = (await missing.json()) as { error: { code: string } }
    expect(missingPayload.error.code).toBe("VALIDATION_ERROR")

    const count = await db.order.count({
      where: { publicReference: firstPayload.data.order.publicReference },
    })
    expect(count).toBe(1)
  })

  test("dine-in checkout seats the table and records the table session", async ({ page }) => {
    test.setTimeout(90_000)
    const org = await e2eOrg()
    const branch = await db.branch.findFirst({ where: { organizationId: org.id } })
    if (!branch) throw new Error("Branch missing")
    const table = await db.table.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        label: unique("Audit Table"),
        zone: "Patio",
        seats: 4,
        status: "free",
        updatedAt: new Date(),
      },
    })

    await page.goto(STORE + "/?table=" + table.id)
    await page.getByRole("button", { name: /Mains/ }).click()
    await page
      .locator("article")
      .filter({ hasText: "E2E Curry" })
      .getByRole("button", { name: "Add" })
      .click()
    await page.getByRole("link", { name: /Cart · 1/ }).click()
    await page.getByRole("link", { name: "Go to checkout" }).click()
    await expect(page.getByText("Dine-in order for your table.")).toBeVisible()
    await page.getByRole("button", { name: "Place order" }).click()
    await page.waitForURL(/\/orders\/ORD-/, { timeout: 30_000 })
    const reference = page.url().split("/orders/")[1]!
    await expect(page.getByRole("heading", { name: "Order " + reference })).toBeVisible()
    await expect(page.getByText(table.label)).toBeVisible()

    const order = await db.order.findFirst({ where: { publicReference: reference } })
    expect(order?.channel).toBe("dine_in")
    expect(order?.tableSessionId).toBeTruthy()

    const session = await db.tableSession.findUnique({
      where: { id: order!.tableSessionId! },
    })
    expect(session?.status).toBe("open")
    expect(session?.tableId).toBe(table.id)
    const updatedTable = await db.table.findUnique({ where: { id: table.id } })
    expect(updatedTable?.status).toBe("occupied")
  })

  test("guest order history list is empty on a fresh device", async ({ page }) => {
    await page.goto(STORE + "/orders")
    await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible()
    await expect(page.getByText("No orders yet")).toBeVisible()
  })
})
