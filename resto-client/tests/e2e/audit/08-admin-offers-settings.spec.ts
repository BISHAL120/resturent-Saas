import { expect, test } from "@playwright/test"

import { STORE, db, e2eOrg, openAdmin, unique } from "./helpers"

test.describe("Admin offers and settings", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("offers can be created, shown to guests, paused and deleted", async ({ page }) => {
    test.setTimeout(90_000)
    const code = ("DEAL" + Date.now().toString(36)).toUpperCase().slice(0, 18)
    const title = unique("15% audit offer")
    const endsAt = new Date(Date.now() + 2 * 24 * 3600_000)
      .toISOString()
      .slice(0, 16)

    await openAdmin(page)
    await page.goto(STORE + "/admin/offers")
    await expect(page.getByRole("heading", { name: "Offers", level: 1 })).toBeVisible()

    await page.getByRole("button", { name: "Create offer" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#offer-code").fill(code)
    await dialog.locator("#offer-title").fill(title)
    await dialog.locator("#offer-type").selectOption("percent")
    await dialog.locator("#offer-value").fill("15")
    await dialog.locator("#offer-min").fill("5.00")
    await dialog.locator("#offer-ends").fill(endsAt)
    await dialog.locator("#offer-max").fill("50")
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/v1/admin/offers"),
      ),
      dialog.getByRole("button", { name: "Create offer" }).click(),
    ])
    expect(created.status()).toBe(201)

    const row = page.getByRole("row").filter({ hasText: code })
    await expect(row).toBeVisible()
    await expect(row.getByRole("cell", { name: "15%", exact: true })).toBeVisible()
    await expect(row.getByRole("cell", { name: "$5.00", exact: true })).toBeVisible()
    await expect(row.getByText("Active")).toBeVisible()
    await expect(row.getByText("0 / 50")).toBeVisible()

    const offer = await db.offer.findFirst({ where: { code } })
    expect(offer?.type).toBe("percent")
    expect(offer?.value).toBe(15)
    expect(offer?.minOrderMinor).toBe(500)
    expect(offer?.maxRedemptions).toBe(50)
    expect(offer?.active).toBe(true)

    // Guests see the active offer.
    await page.goto(STORE + "/")
    await expect(page.getByText(code)).toBeVisible()
    await expect(page.getByText(title)).toBeVisible()

    // Pause it and confirm guests no longer see it.
    await page.goto(STORE + "/admin/offers")
    const activeRow = page.getByRole("row").filter({ hasText: code })
    const [paused] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/offers/"),
      ),
      activeRow.getByRole("button", { name: "Pause" }).click(),
    ])
    expect(paused.status()).toBe(200)
    await expect(activeRow.getByText("Paused")).toBeVisible({ timeout: 10_000 })
    await expect.poll(async () => (await db.offer.findFirst({ where: { code } }))?.active).toBe(false)

    await page.goto(STORE + "/")
    await expect(page.getByText(code)).toHaveCount(0)

    // Delete the offer.
    await page.goto(STORE + "/admin/offers")
    const pausedRow = page.getByRole("row").filter({ hasText: code })
    await pausedRow.getByRole("button", { name: "Delete" }).click()
    const [deleted] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/offers/"),
      ),
      page.getByRole("dialog").getByRole("button", { name: "Delete" }).click(),
    ])
    expect(deleted.status()).toBe(200)
    await expect.poll(async () => db.offer.count({ where: { code } })).toBe(0)
  })

  test("fixed-value offers are stored in minor units and invalid percentages are blocked", async ({
    page,
  }) => {
    const code = ("FIX" + Date.now().toString(36)).toUpperCase().slice(0, 18)

    await openAdmin(page)
    await page.goto(STORE + "/admin/offers")
    await page.getByRole("button", { name: "Create offer" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#offer-code").fill(code)
    await dialog.locator("#offer-title").fill("Fixed 5 off")
    await dialog.locator("#offer-type").selectOption("fixed")
    await dialog.locator("#offer-value").fill("5.00")
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/v1/admin/offers"),
      ),
      dialog.getByRole("button", { name: "Create offer" }).click(),
    ])
    expect(created.status()).toBe(201)
    const offer = await db.offer.findFirst({ where: { code } })
    expect(offer?.type).toBe("fixed")
    expect(offer?.value).toBe(500)

    // 101% is invalid; the submit button stays disabled.
    await page.goto(STORE + "/admin/offers")
    await page.getByRole("button", { name: "Create offer" }).click()
    const invalidDialog = page.getByRole("dialog")
    await invalidDialog.locator("#offer-code").fill("INVALID")
    await invalidDialog.locator("#offer-title").fill("Invalid")
    await invalidDialog.locator("#offer-value").fill("101")
    await expect(invalidDialog.getByRole("button", { name: "Create offer" })).toBeDisabled()
    await invalidDialog.getByRole("button", { name: "Cancel" }).click()

    await db.offer.delete({ where: { id: offer!.id } })
  })

  test("workspace settings persist and billing is displayed", async ({ page }) => {
    await openAdmin(page)
    await page.goto(STORE + "/admin/settings")
    await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Plan & billing" })).toBeVisible()
    await expect(page.getByText("Growth", { exact: true })).toBeVisible()
    await expect(page.getByText("active", { exact: true })).toBeVisible()

    const original = await e2eOrg()
    const newName = "E2E Bistro Audit"
    try {
      await page.locator("#org-name").fill(newName)
      await page.locator("#org-timezone").fill("Europe/London")
      await page.locator("#org-currency").selectOption("BDT")
      const [saved] = await Promise.all([
        page.waitForResponse(
          (response) =>
            response.request().method() === "PATCH" &&
            response.url().endsWith("/api/v1/admin/settings"),
        ),
        page.getByRole("button", { name: "Save changes" }).click(),
      ])
      expect(saved.status()).toBe(200)
      await expect(page.getByText("Settings saved.")).toBeVisible()

      const updated = await db.organization.findUnique({ where: { id: original.id } })
      expect(updated?.name).toBe(newName)
      expect(updated?.timezone).toBe("Europe/London")
      expect(updated?.defaultCurrency).toBe("BDT")

      await page.reload()
      await expect(page.locator("#org-name")).toHaveValue(newName)
      await expect(page.locator("#org-timezone")).toHaveValue("Europe/London")
      await expect(page.locator("#org-currency")).toHaveValue("BDT")
    } finally {
      await db.organization.update({
        where: { id: original.id },
        data: {
          name: "E2E Bistro",
          timezone: "UTC",
          defaultCurrency: "USD",
        },
      })
    }
  })
})
