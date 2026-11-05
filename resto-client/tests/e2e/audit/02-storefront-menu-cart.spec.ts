import { expect, test } from "@playwright/test"

import { STORE, db, e2eOrg } from "./helpers"

test.describe("Storefront menu, cart and offers", () => {
  test.beforeAll(async () => {
    const org = await e2eOrg()
    let drinks = await db.menuCategory.findFirst({
      where: { organizationId: org.id, name: "Drinks" },
    })
    if (!drinks) {
      drinks = await db.menuCategory.create({
        data: {
          organizationId: org.id,
          name: "Drinks",
          slug: "drinks",
          active: true,
          updatedAt: new Date(),
        },
      })
    }
    const lemonade = await db.menuItem.findFirst({
      where: { organizationId: org.id, name: "Audit Lemonade" },
    })
    if (!lemonade) {
      await db.menuItem.create({
        data: {
          organizationId: org.id,
          categoryId: drinks.id,
          name: "Audit Lemonade",
          description: "Freshly squeezed",
          priceMinor: 400,
          station: "Bar",
          available: true,
          updatedAt: new Date(),
        },
      })
    }
  })

  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("menu renders, add-to-cart persists and cart quantities work", async ({ page }) => {
    await page.goto(STORE + "/")
    await expect(page.getByRole("heading", { name: "E2E Bistro" })).toBeVisible()
    await expect(page.getByRole("button", { name: /Mains/ })).toBeVisible()
    await page.getByRole("button", { name: /Mains/ }).click()
    await expect(page.getByRole("heading", { name: "E2E Curry" })).toBeVisible()
    await expect(page.getByText("$12.00").first()).toBeVisible()

    const curry = page.locator("article").filter({ hasText: "E2E Curry" })
    await curry.getByRole("button", { name: "Add" }).click()
    await expect(page.getByRole("link", { name: /Cart · 1/ })).toBeVisible()

    const stored = await page.evaluate(() =>
      window.localStorage.getItem("rmp-guest-cart-v1"),
    )
    expect(stored).toContain("items")

    await page.reload()
    await expect(page.getByRole("link", { name: /Cart · 1/ })).toBeVisible()
    await page.getByRole("link", { name: /Cart · 1/ }).click()

    await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible()
    await expect(page.getByText("E2E Curry").first()).toBeVisible()
    await expect(page.getByText("$12.00").first()).toBeVisible()

    await page.getByRole("button", { name: "Add one E2E Curry" }).click()
    await expect(page.getByText("$24.00").first()).toBeVisible()

    await page.getByRole("button", { name: "Remove one E2E Curry" }).click()
    await expect(page.getByText("$12.00").first()).toBeVisible()

    await page.getByRole("button", { name: "Clear" }).click()
    await expect(page.getByText("Your cart is empty")).toBeVisible()
  })

  test("category tabs switch the visible menu", async ({ page }) => {
    await page.goto(STORE + "/")
    await page.getByRole("button", { name: /Mains/ }).click()
    await expect(page.getByRole("heading", { name: "E2E Curry" })).toBeVisible()

    await page.getByRole("button", { name: /Drinks/ }).click()
    await expect(page.getByRole("heading", { name: "Audit Lemonade" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "E2E Curry" })).toHaveCount(0)

    await page.getByRole("button", { name: /Mains/ }).click()
    await expect(page.getByRole("heading", { name: "E2E Curry" })).toBeVisible()
  })

  test("unavailable and future-sold-out items are hidden from guests", async ({ page }) => {
    const item = await db.menuItem.findFirst({ where: { name: "E2E Curry" } })
    if (!item) throw new Error("E2E Curry missing")

    try {
      await db.menuItem.update({
        where: { id: item.id },
        data: { available: false },
      })
      await page.goto(STORE + "/")
      await expect(page.getByRole("heading", { name: "E2E Curry" })).toHaveCount(0)
      // A category with no available items disappears entirely.
      await expect(page.getByRole("button", { name: /Mains/ })).toHaveCount(0)

      await db.menuItem.update({
        where: { id: item.id },
        data: {
          available: true,
          soldOutUntil: new Date(Date.now() + 60 * 60_000),
        },
      })
      await page.reload()
      await expect(page.getByRole("heading", { name: "E2E Curry" })).toHaveCount(0)
      await expect(page.getByRole("button", { name: /Mains/ })).toHaveCount(0)
    } finally {
      await db.menuItem.update({
        where: { id: item.id },
        data: { available: true, soldOutUntil: null },
      })
    }

    await page.reload()
    await page.getByRole("button", { name: /Mains/ }).click()
    await expect(page.getByRole("heading", { name: "E2E Curry" })).toBeVisible()
  })

  test("offer codes apply a discount, reject unknown codes and do not redeem on quote", async ({
    page,
  }) => {
    const org = await e2eOrg()
    const code = ("AUDIT" + Date.now().toString(36)).toUpperCase().slice(0, 20)
    const offer = await db.offer.create({
      data: {
        organizationId: org.id,
        code,
        title: "10% audit offer",
        type: "percent",
        value: 10,
        active: true,
        minOrderMinor: 0,
        updatedAt: new Date(),
      },
    })

    try {
      await page.goto(STORE + "/")
      await page.getByRole("button", { name: /Mains/ }).click()
      await page
        .locator("article")
        .filter({ hasText: "E2E Curry" })
        .getByRole("button", { name: "Add" })
        .click()
      await page.getByRole("link", { name: /Cart · 1/ }).click()

      await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible()
      await page.getByLabel("Offer code").fill(code)
      await page.getByRole("button", { name: "Apply" }).click()
      await expect(page.getByText("Applied " + code)).toBeVisible()
      await expect(page.getByText("Discount", { exact: true })).toBeVisible()
      await expect(page.getByText("$10.80").first()).toBeVisible()

      await page.getByLabel("Offer code").fill("NOT-A-CODE")
      await page.getByRole("button", { name: "Apply" }).click()
      await expect(
        page.getByText(/not valid|not available|could not be applied/i).first(),
      ).toBeVisible({
        timeout: 10_000,
      })
      // Observation: the cart still labels the rejected code as "Applied".
      await expect(page.getByText("Applied NOT-A-CODE")).toBeVisible()

      await page.getByRole("button", { name: "remove", exact: true }).click()
      await expect(page.getByText("Applied " + code)).toHaveCount(0)

      const after = await db.offer.findUnique({ where: { id: offer.id } })
      expect(after?.redemptionCount).toBe(0)
    } finally {
      await db.offer.delete({ where: { id: offer.id } }).catch(() => {})
    }
  })

  test("offers below their minimum order are rejected", async ({ page }) => {
    const org = await e2eOrg()
    const code = ("MIN" + Date.now().toString(36)).toUpperCase().slice(0, 20)
    const offer = await db.offer.create({
      data: {
        organizationId: org.id,
        code,
        title: "Large order only",
        type: "percent",
        value: 10,
        active: true,
        minOrderMinor: 10_000,
        updatedAt: new Date(),
      },
    })

    try {
      await page.goto(STORE + "/")
      await page.getByRole("button", { name: /Mains/ }).click()
      await page
        .locator("article")
        .filter({ hasText: "E2E Curry" })
        .getByRole("button", { name: "Add" })
        .click()
      await page.getByRole("link", { name: /Cart · 1/ }).click()
      await page.getByLabel("Offer code").fill(code)
      await page.getByRole("button", { name: "Apply" }).click()
      await expect(page.getByText(/minimum order/i)).toBeVisible({ timeout: 10_000 })
      await expect(page.getByText("Discount", { exact: true })).toHaveCount(0)
      expect((await db.offer.findUnique({ where: { id: offer.id } }))?.redemptionCount).toBe(0)
    } finally {
      await db.offer.delete({ where: { id: offer.id } }).catch(() => {})
    }
  })

  test("empty cart page and checkout guard", async ({ page }) => {
    await page.goto(STORE + "/cart")
    await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible()
    await expect(page.getByText("Your cart is empty")).toBeVisible()

    await page.goto(STORE + "/checkout")
    await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Back to menu" })).toBeVisible()
  })
})
