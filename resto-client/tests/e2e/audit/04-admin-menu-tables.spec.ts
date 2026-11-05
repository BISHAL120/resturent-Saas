import { expect, test } from "@playwright/test"

import {
  STORE,
  createGuestOrder,
  db,
  getMenuItem,
  openAdmin,
  unique,
} from "./helpers"

test.describe("Admin overview, menu and tables", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("admin overview shows live KPIs, recent orders and navigation", async ({ page }) => {
    const item = await getMenuItem("E2E Curry")
    const { order } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })

    await openAdmin(page)

    await expect(page.getByRole("heading", { name: "Welcome, E2E Bistro" })).toBeVisible()
    for (const label of [
      "Gross (7 days)",
      "Orders (7 days)",
      "Average order",
      "Open orders",
    ]) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible()
    }
    await expect(page.getByText("Recent orders")).toBeVisible()
    await expect(page.getByRole("link", { name: order.publicReference })).toBeVisible()

    for (const label of [
      "Overview",
      "Orders",
      "KDS",
      "Tables",
      "Menu",
      "Staff Roles",
      "Customers",
      "Employees",
      "Finance",
      "Inventory",
      "Reports",
      "Offers",
      "Service Requests",
      "Settings",
    ]) {
      await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible()
    }

    await page.getByRole("button", { name: "Menu", exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/menu$/)
    await expect(page.getByRole("heading", { name: "Menu", exact: true })).toBeVisible()

    await page.goto(STORE + "/admin")
    await page.getByRole("link", { name: "Open orders" }).click()
    await expect(page).toHaveURL(/\/admin\/orders$/)
  })

  test("admin can create, edit, toggle and delete menu items and categories", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const categoryName = unique("Audit Cat")
    const itemName = unique("Audit Dish")

    await openAdmin(page)
    await page.goto(STORE + "/admin/menu")
    await expect(page.getByRole("heading", { name: "Menu", exact: true })).toBeVisible()

    await page.getByRole("button", { name: "Add category" }).click()
    const categoryDialog = page.getByRole("dialog")
    await expect(categoryDialog.getByRole("heading", { name: "Add category" })).toBeVisible()
    await categoryDialog.getByLabel("Category name").fill(categoryName)
    await categoryDialog.getByRole("button", { name: "Add category" }).click()
    await expect(page.getByRole("button", { name: new RegExp("^" + categoryName) })).toBeVisible()

    await page.getByRole("button", { name: new RegExp("^" + categoryName) }).click()
    await page.getByRole("button", { name: "Add item" }).click()
    const itemDialog = page.getByRole("dialog")
    await expect(itemDialog.getByRole("heading", { name: "Add item" })).toBeVisible()
    await itemDialog.locator("#item-name").fill(itemName)
    await itemDialog.locator("#item-price").fill("9.50")
    await itemDialog.locator("#item-station").fill("Grill")
    await itemDialog.getByRole("button", { name: "Add item" }).click()
    await expect(page.getByText(itemName)).toBeVisible()
    await expect(page.getByText("$9.50")).toBeVisible()

    // Edit the item.
    let row = page.getByRole("row").filter({ hasText: itemName })
    await row.getByRole("button", { name: "Edit" }).click()
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Edit item" })).toBeVisible()
    await page.getByRole("dialog").locator("#item-name").fill(itemName + " Pro")
    await page.getByRole("dialog").locator("#item-price").fill("11.25")
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click()
    await expect(page.getByText(itemName + " Pro")).toBeVisible()
    await expect(page.getByText("$11.25")).toBeVisible()

    // Toggle availability and verify the database.
    row = page.getByRole("row").filter({ hasText: itemName + " Pro" })
    await row.getByRole("button", { name: "Mark sold out" }).click()
    await expect(row.getByText("Sold out", { exact: true })).toBeVisible()
    await expect
      .poll(async () => {
        const current = await db.menuItem.findFirst({ where: { name: itemName + " Pro" } })
        return current?.available
      })
      .toBe(false)

    await row.getByRole("button", { name: "Mark available" }).click()
    await expect(row.getByText("Available", { exact: true })).toBeVisible()
    await expect
      .poll(async () => {
        const current = await db.menuItem.findFirst({ where: { name: itemName + " Pro" } })
        return current?.available
      })
      .toBe(true)

    // A non-empty category cannot be deleted.
    await page.getByRole("button", { name: /^Mains/ }).click()
    await page.getByRole("button", { name: "Delete category" }).click()
    const [categoryDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/menu/categories/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(categoryDelete.status()).toBe(409)
    await expect(
      page.getByText("Move or delete the category's items before deleting it."),
    ).toBeVisible({ timeout: 10_000 })
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByRole("button", { name: /^Mains/ })).toBeVisible()

    // Delete the item, then the now-empty category.
    await page.getByRole("button", { name: new RegExp("^" + categoryName) }).click()
    row = page.getByRole("row").filter({ hasText: itemName + " Pro" })
    await row.getByRole("button", { name: "Delete" }).click()
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Delete menu item?" })).toBeVisible()
    const [itemDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/menu/items/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(itemDelete.status()).toBe(200)
    await expect(page.getByText(itemName + " Pro")).toHaveCount(0, { timeout: 10_000 })

    await page.getByRole("button", { name: "Delete category" }).click()
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Delete category?" })).toBeVisible()
    const [categoryFinalDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/menu/categories/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(categoryFinalDelete.status()).toBe(200)
    await expect(page.getByRole("button", { name: new RegExp("^" + categoryName) })).toHaveCount(0, {
      timeout: 10_000,
    })

    await expect.poll(async () => db.menuItem.count({ where: { name: itemName + " Pro" } })).toBe(0)
    await expect.poll(async () => db.menuCategory.count({ where: { name: categoryName } })).toBe(0)
  })

  test("admin can create, edit and delete tables; occupied tables cannot be deleted", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const label = unique("Audit Table")
    const renamed = label + " X"

    await openAdmin(page)
    await page.goto(STORE + "/admin/tables")
    await expect(page.getByRole("heading", { name: "Tables", exact: true })).toBeVisible()

    await page.getByRole("button", { name: "Add table" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#table-label").fill(label)
    await dialog.locator("#table-zone").fill("Patio")
    await dialog.locator("#table-seats").fill("6")
    await dialog.getByRole("button", { name: "Add table" }).click()
    const card = page.locator("article").filter({ hasText: label })
    await expect(card).toBeVisible()
    await expect(card.getByText("Patio · 6 seats")).toBeVisible()

    await card.getByRole("button", { name: "Edit" }).click()
    await page.getByRole("dialog").locator("#table-label").fill(renamed)
    await page.getByRole("dialog").locator("#table-seats").fill("4")
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click()
    const renamedCard = page.locator("article").filter({ hasText: renamed })
    await expect(renamedCard).toBeVisible()
    await expect(renamedCard.getByText("Patio · 4 seats")).toBeVisible()

    const table = await db.table.findFirst({ where: { label: renamed } })
    expect(table?.seats).toBe(4)

    // Simulate an open session; the API must refuse deletion.
    await db.table.update({ where: { id: table!.id }, data: { status: "occupied" } })
    await db.tableSession.create({
      data: {
        organizationId: table!.organizationId,
        tableId: table!.id,
        status: "open",
        guestCount: 2,
        updatedAt: new Date(),
      },
    })
    await page.reload()
    const occupiedCard = page.locator("article").filter({ hasText: renamed })
    await expect(occupiedCard.getByText("Open session")).toBeVisible()
    await occupiedCard.getByRole("button", { name: "Delete" }).click()
    const [blockedDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/tables/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(blockedDelete.status(), "open-session delete must be rejected").toBe(409)
    const blockedBody = (await blockedDelete.json()) as { error: { code: string } }
    expect(blockedBody.error.code).toBe("STATE_CONFLICT")
    await expect(page.getByText("Clear the table's open session before deleting it.")).toBeVisible()
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click()
    await expect.poll(async () => db.table.count({ where: { id: table!.id } })).toBe(1)

    // Close the session, then delete.
    await db.tableSession.updateMany({
      where: { tableId: table!.id, status: "open" },
      data: { status: "closed", closedAt: new Date() },
    })
    await db.table.update({ where: { id: table!.id }, data: { status: "free" } })
    await page.reload()
    const freeCard = page.locator("article").filter({ hasText: renamed })
    await freeCard.getByRole("button", { name: "Delete" }).click()
    const [finalDelete] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/tables/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(finalDelete.status()).toBe(200)
    await expect(page.locator("article").filter({ hasText: renamed })).toHaveCount(0, {
      timeout: 10_000,
    })
    expect(await db.table.count({ where: { id: table!.id } })).toBe(0)
  })
})
