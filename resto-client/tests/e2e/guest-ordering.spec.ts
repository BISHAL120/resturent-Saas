import { expect, test, type Browser } from "@playwright/test"

/**
 * Guest ordering end-to-end: storefront → cart → checkout → tracking, then a
 * manager accepts the order and the kitchen starts/readies it.
 *
 * Requires a seeded demo tenant and a running API. It is opt-in so the docs
 * suite stays runnable without infrastructure:
 *
 *   cd resto-server
 *   pnpm db:deploy && pnpm db:seed
 *   pnpm dev                       # :4000
 *
 *   cd resto-client
 *   pnpm test:e2e:install          # once, installs Chromium
 *   E2E_ORDERING=1 pnpm test:e2e
 */
const ENABLED = process.env.E2E_ORDERING === "1"

function storefrontBase(): string {
  const base = process.env.E2E_BASE_URL ?? test.info().project.use.baseURL
  if (!base) throw new Error("No baseURL configured for the E2E test.")
  const url = new URL(base)
  return url.protocol + "//demo.localhost:" + url.port
}

async function login(
  browser: Browser,
  base: string,
  email: string,
  password: string,
  next: "/manager" | "/kitchen",
) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(base + "/login?next=" + encodeURIComponent(next))
  await page.locator("#email").fill(email)
  await page.locator("#password").fill(password)
  await page.getByRole("button", { name: "Sign In to Workspace" }).click()
  await page.waitForURL(new RegExp(next.replace("/", "\\/")))
  return { context, page }
}

test("guest orders, staff accept, kitchen readies, guest sees ready", async ({
  browser,
}) => {
  test.skip(!ENABLED, "Set E2E_ORDERING=1 with the seeded demo API running.")
  test.setTimeout(120_000)
  const base = storefrontBase()
  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()

  await guest.goto(base + "/")
  await expect(guest.getByRole("heading", { level: 1 })).toBeVisible()

  await guest.getByRole("button", { name: "Add", exact: true }).first().click()
  await guest.getByRole("link", { name: /Cart/ }).click()
  await expect(guest.getByRole("heading", { name: "Your cart" })).toBeVisible()

  await guest.getByRole("link", { name: "Go to checkout" }).click()
  await expect(guest.getByRole("heading", { name: "Checkout" })).toBeVisible()

  await guest.getByRole("button", { name: "Takeaway", exact: true }).click()
  await guest.locator("#guest-name").fill("E2E Guest")
  await guest.locator("#guest-phone").fill("+8801700009999")
  await guest.getByRole("button", { name: "Place order" }).click()

  await guest.waitForURL(/\/orders\/ORD-[A-Z0-9]+/)
  const reference = guest.url().split("/orders/")[1]!
  expect(reference).toMatch(/^ORD-[A-Z0-9]+$/)
  await expect(
    guest.getByRole("heading", { name: "Order " + reference }),
  ).toBeVisible()

  // Manager accepts the submitted order.
  const manager = await login(
    browser,
    base,
    "manager@demo.local",
    "DemoManager123!",
    "/manager",
  )
  await manager.page.goto(base + "/manager/orders")
  const managerCard = manager.page
    .locator("article")
    .filter({ hasText: reference })
  await expect(managerCard).toBeVisible()
  await managerCard.getByRole("button", { name: "Accept" }).click()
  await expect(managerCard.getByText("accepted", { exact: true })).toBeVisible({
    timeout: 15_000,
  })
  await manager.context.close()

  // Kitchen starts and readies the item.
  const kitchen = await login(
    browser,
    base,
    "kitchen@demo.local",
    "DemoKitchen123!",
    "/kitchen",
  )
  await kitchen.page.goto(base + "/kitchen")
  const ticket = kitchen.page.locator("article").filter({ hasText: reference })
  await expect(ticket).toBeVisible({ timeout: 15_000 })

  const startButton = ticket.getByRole("button", { name: "Start" }).first()
  await expect(startButton).toBeVisible()
  await startButton.click()

  const readyButton = ticket.getByRole("button", { name: "Ready" }).first()
  await expect(readyButton).toBeVisible({ timeout: 15_000 })
  await readyButton.click()
  await expect(ticket).toHaveCount(0, { timeout: 15_000 })
  await kitchen.context.close()

  // The guest refreshes tracking and sees the ready state.
  await guest.reload()
  const statusBadge = guest
    .locator("header")
    .getByText("ready", { exact: true })
  await expect(statusBadge).toBeVisible({ timeout: 15_000 })
  await expect(guest.getByText("✓ Ready", { exact: true })).toBeVisible()

  await guestContext.close()
})
