import { expect, test } from "@playwright/test"

test("documentation portal is public and lists the current surfaces", async ({
  page,
}) => {
  await page.goto("/docs")

  await expect(page).toHaveTitle("RestoOS — Documentation")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Run the restaurant from one screen."
  )

  for (const section of [
    "Guest storefront",
    "Admin",
    "Manager",
    "Waiter",
    "Kitchen",
    "Access & tenancy",
    "API surface",
  ]) {
    await expect(
      page.getByRole("heading", { name: section, level: 2, exact: true })
    ).toBeVisible()
  }

  await expect(page.getByText("Demo credentials")).toBeVisible()
  const port = new URL(page.url()).port
  await expect(
    page.getByText(`saffron-salt.localhost:${port}`, { exact: true })
  ).toBeVisible()
  await expect(page.getByText("38 routes, 6 chapters.")).toBeVisible()
  await expect(page.getByRole("link", { name: "API Health" })).toHaveAttribute(
    "href",
    "/api/health"
  )
})

test("docs credential links prefill sign-in and strip the query", async ({
  page,
}) => {
  await page.goto(
    "/sign-in?email=admin%40saffronandsalt.test&password=demo-password-123"
  )

  await expect(page.locator("#email")).toHaveValue("admin@saffronandsalt.test")
  await expect(page.locator("#password")).toHaveValue("demo-password-123")
  await expect(page).toHaveURL(/\/sign-in$/)
})
