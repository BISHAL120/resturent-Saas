import { expect, test } from "@playwright/test"

const STORE = "http://e2e-bistro.localhost:3100"

test("guest places an order, tracks it and calls the waiter", async ({ page }) => {
  await page.goto(STORE + "/")
  await expect(page.getByRole("heading", { name: "E2E Bistro" })).toBeVisible()

  await page.getByRole("button", { name: "Add" }).first().click()
  await page.getByRole("link", { name: /Cart · 1/ }).click()

  await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible()
  await page.getByRole("link", { name: "Go to checkout" }).click()

  await page.getByLabel("Name (optional)").fill("E2E Guest")
  await page.getByRole("button", { name: "Place order" }).click()

  await expect(page).toHaveURL(/\/orders\/ORD-/, { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: /Order ORD-/ })).toBeVisible()
  await expect(page.getByText("Order placed")).toBeVisible()

  await page.getByRole("button", { name: "Water" }).click()
  await expect(page.getByText(/member of staff has been notified/)).toBeVisible()
})

test("waiter signs in and cannot open the admin panel", async ({ page }) => {
  await page.goto(STORE + "/login")
  await page.locator("#email").fill("e2e-waiter@e2e.test")
  await page.locator("#password").fill("e2e-password-123")
  await page.getByRole("button", { name: "Sign In to Workspace" }).click()

  await expect(page).toHaveURL(/\/waiter$/, { timeout: 20_000 })
  await expect(page.getByText("Floor").first()).toBeVisible()

  await page.goto(STORE + "/admin")
  await expect(page).not.toHaveURL(/\/admin$/, { timeout: 20_000 })
})

test("admin signs in and sees the live overview", async ({ page }) => {
  await page.goto(STORE + "/login")
  await page.locator("#email").fill("e2e-admin@e2e.test")
  await page.locator("#password").fill("e2e-password-123")
  await page.getByRole("button", { name: "Sign In to Workspace" }).click()

  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible()
})
