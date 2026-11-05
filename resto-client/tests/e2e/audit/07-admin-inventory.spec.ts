import { expect, test } from "@playwright/test"

import { STORE, db, getMenuItem, openAdmin, unique } from "./helpers"

test.describe("Admin inventory", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("ingredients, stock movements, low-stock filter and recipe editing work", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const name = unique("Audit Rice")
    const sku = unique("RICE").toUpperCase()
    const curry = await getMenuItem("E2E Curry")

    await openAdmin(page)
    await page.goto(STORE + "/admin/inventory")
    await expect(page.getByRole("heading", { name: "Inventory", level: 1 })).toBeVisible()

    await page.getByRole("button", { name: "Add ingredient" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#ingredient-name").fill(name)
    await dialog.locator("#ingredient-sku").fill(sku)
    await dialog.locator("#ingredient-unit").fill("g")
    await dialog.locator("#ingredient-reorder").fill("10")
    await dialog.locator("#ingredient-qty").fill("5")
    await dialog.getByRole("button", { name: "Add ingredient" }).click()

    const row = page.getByRole("row").filter({ hasText: name })
    await expect(row).toBeVisible()
    await expect(row.getByText("Low")).toBeVisible()
    await expect(row.getByText("5 g")).toBeVisible()

    const ingredient = await db.ingredient.findFirst({
      where: { name, organizationId: (await db.organization.findUnique({ where: { slug: "e2e-bistro" } }))!.id },
    })
    expect(ingredient?.sku).toBe(sku)
    expect(ingredient?.quantity).toBe(5)

    await page.getByRole("button", { name: /Low stock only/ }).click()
    await expect(row).toBeVisible()
    await page.getByRole("button", { name: /Low stock only/ }).click()

    // Receipt of 20 raises stock above the reorder level.
    await row.getByRole("button", { name: "Movement" }).click()
    const movement = page.getByRole("dialog")
    await movement.locator("#movement-type").selectOption("receipt")
    await movement.locator("#movement-delta").fill("20")
    await movement.locator("#movement-reason").fill("Delivery")
    const [receipt] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().includes("/movements"),
      ),
      movement.getByRole("button", { name: "Record" }).click(),
    ])
    expect(receipt.status()).toBe(201)
    await expect(row.getByText("25 g")).toBeVisible({ timeout: 10_000 })
    await expect(row.getByText("OK")).toBeVisible()

    // Waste of 10 lowers it again.
    await row.getByRole("button", { name: "Movement" }).click()
    const wasteDialog = page.getByRole("dialog")
    await wasteDialog.locator("#movement-type").selectOption("waste")
    await wasteDialog.locator("#movement-delta").fill("-10")
    await wasteDialog.locator("#movement-reason").fill("Spoiled")
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().includes("/movements"),
      ),
      wasteDialog.getByRole("button", { name: "Record" }).click(),
    ])
    await expect(row.getByText("15 g")).toBeVisible({ timeout: 10_000 })

    expect(await db.ingredient.count({ where: { name, quantity: 15 } })).toBe(1)
    const movements = await db.stockMovement.findMany({
      where: { ingredientId: ingredient!.id },
      orderBy: { createdAt: "asc" },
    })
    expect(movements.map((entry) => [entry.type, entry.delta])).toEqual([
      ["receipt", 20],
      ["waste", -10],
    ])

    // Zero delta is rejected by the UI.
    await row.getByRole("button", { name: "Movement" }).click()
    const zeroDialog = page.getByRole("dialog")
    await zeroDialog.locator("#movement-delta").fill("0")
    await expect(zeroDialog.getByRole("button", { name: "Record" })).toBeDisabled()
    await zeroDialog.getByRole("button", { name: "Cancel" }).click()

    // Movements tab shows the ledger with filters.
    await page.getByRole("button", { name: "Movements", exact: true }).click()
    await expect(page.getByRole("button", { name: "All", exact: true })).toBeVisible()
    await expect(page.getByText("Delivery")).toBeVisible()
    await expect(page.getByText("Spoiled")).toBeVisible()
    await page.getByRole("button", { name: "Waste", exact: true }).click()
    await expect(page.getByText("Spoiled")).toBeVisible()
    await expect(page.getByText("Delivery")).toHaveCount(0)

    // Attach a recipe to E2E Curry.
    await page.getByRole("button", { name: "Recipes", exact: true }).click()
    await page.locator("#recipe-item").selectOption(curry.id)
    await page.locator("#add-ingredient").selectOption(ingredient!.id)
    await page.getByLabel("Quantity for " + name).fill("2")
    const [recipeSave] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PUT" &&
          response.url().includes("/recipe"),
      ),
      page.getByRole("button", { name: "Save recipe" }).click(),
    ])
    expect(recipeSave.status()).toBe(200)

    const recipeLine = await db.recipeLine.findFirst({
      where: { menuItemId: curry.id, ingredientId: ingredient!.id },
    })
    expect(recipeLine?.quantity).toBe(2)
  })

  test("duplicate ingredient SKU is rejected with a visible error", async ({ page }) => {
    const existing = await db.ingredient.findFirst({
      where: { sku: { startsWith: "RICE" } },
      orderBy: { createdAt: "desc" },
    })
    if (!existing) throw new Error("Ingredient fixture missing")

    await openAdmin(page)
    await page.goto(STORE + "/admin/inventory")
    await page.getByRole("button", { name: "Add ingredient" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#ingredient-name").fill(unique("Duplicate Rice"))
    await dialog.locator("#ingredient-sku").fill(existing.sku)
    await dialog.locator("#ingredient-unit").fill("g")
    await dialog.locator("#ingredient-qty").fill("1")
    await dialog.getByRole("button", { name: "Add ingredient" }).click()
    await expect(dialog.getByText(/already exists|duplicate|SKU/i).first()).toBeVisible({
      timeout: 10_000,
    })
    await expect(dialog).toBeVisible()
  })
})
