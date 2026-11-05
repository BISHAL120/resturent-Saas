import { expect, test } from "@playwright/test"

import { ADMIN, STORE, db, signIn, unique } from "./helpers"

test.describe("Landing page and public auth", () => {
  test("landing page renders all sections and its links resolve", async ({ page }) => {
    await page.goto("http://localhost:3100")

    await expect(
      page.getByRole("heading", {
        name: /One platform\. Dedicated workspaces for every role/i,
      }),
    ).toBeVisible()
    await expect(page.getByRole("heading", { name: "4 Distinct Dashboards for 4 Core Roles" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Choose the Right Plan for Your Restaurant" })).toBeVisible()

    for (const plan of ["Starter", "Growth", "Pro"]) {
      await expect(page.getByRole("heading", { name: plan, exact: true })).toBeVisible()
    }
    for (const role of ["Admin", "Manager", "Waiter", "Kitchen"]) {
      await expect(page.getByRole("heading", { name: role, exact: true })).toBeVisible()
    }

    await expect(page.getByRole("link", { name: "Sign In" }).first()).toHaveAttribute("href", "/login")
    await expect(page.getByRole("link", { name: "Start Free Trial" }).first()).toHaveAttribute("href", "/register")
    await expect(page.getByRole("link", { name: /Create Restaurant Workspace/i })).toHaveAttribute("href", "/register")
    await expect(page.getByRole("link", { name: /Sign In to Staff Portal/i })).toHaveAttribute("href", "/login")
    await expect(page.getByRole("link", { name: /View Customer Storefront/i })).toHaveAttribute("href", "/store")

    // Links rendered on the apex should be reachable from the apex.
    for (const path of ["/store", "/docs", "/admin", "/manager", "/waiter", "/kitchen"]) {
      const response = await page.request.get("http://localhost:3100" + path)
      expect.soft(response.status(), "apex link " + path + " should resolve").toBe(200)
    }
  })

  test("apex sign-in rejects bad credentials and signs in a staff user", async ({ page }) => {
    await page.goto("http://localhost:3100/sign-in")
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible()

    await page.locator("#email").fill("e2e-admin@e2e.test")
    await page.locator("#password").fill("definitely-wrong")
    await page.getByRole("button", { name: "Sign In", exact: true }).click()
    await expect(page.getByText(/invalid|credential/i).first()).toBeVisible({ timeout: 15_000 })
    await expect(page).toHaveURL(/\/sign-in$/)

    await page.locator("#password").fill("e2e-password-123")
    await page.getByRole("button", { name: "Sign In", exact: true }).click()
    await page.waitForURL(/e2e-bistro\.localhost:3100\/admin$/, { timeout: 30_000 })
    await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible()

    await page.getByRole("button", { name: "Account menu" }).click()
    await page.getByRole("menuitem", { name: "Sign out" }).click()
    await page.waitForURL(/localhost:3100\/sign-in$/, { timeout: 20_000 })

    await page.goto("http://e2e-bistro.localhost:3100/admin")
    await expect(page).toHaveURL(/\/login\?next=\/admin$/)
  })

  test("create-workspace validates fields, blocks duplicate slugs and creates a trial tenant", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.goto("http://localhost:3100/create-workspace")
    await expect(page.getByRole("heading", { name: "Create Your Restaurant Workspace" })).toBeVisible()

    // Reserved slug is rejected client-side.
    await page.locator("#workspaceName").fill("Audit Workspace")
    await page.locator("#slug").fill("admin")
    await page.locator("#name").click()
    await expect(page.getByText("That subdomain is reserved.")).toBeVisible({ timeout: 10_000 })

    // Duplicate slug is rejected by the API.
    await page.locator("#slug").fill("e2e-bistro")
    await page.locator("#name").fill("Audit Owner")
    await page.locator("#email").fill(unique("dup-owner") + "@audit.test")
    await page.locator("#password").fill("audit-password-123")
    await page.getByRole("button", { name: /Create Workspace & Start Free Trial/i }).click()
    await expect(page.getByText("That workspace URL is unavailable.").first()).toBeVisible({
      timeout: 20_000,
    })
    await expect(page).toHaveURL(/\/create-workspace$/)

    // Successful creation.
    const slug = unique("audit-ws").slice(0, 40)
    const name = "Audit Bistro " + slug.slice(-4)
    const email = unique("owner") + "@audit.test"

    await page.locator("#workspaceName").fill(name)
    await page.locator("#slug").fill(slug)
    await page.locator("#name").fill("Audit Owner")
    await page.locator("#email").fill(email)
    await page.locator("#password").fill("audit-password-123")
    await page.getByRole("button", { name: /Create Workspace & Start Free Trial/i }).click()

    await page.waitForURL(new RegExp(slug + "\\.localhost:3100"), { timeout: 30_000 })
    // The one-time-token handoff may already be redirecting to /admin.
    await page.waitForTimeout(2_000)

    if (!page.url().endsWith("/admin")) {
      await page.locator("#email").fill(email)
      await page.locator("#password").fill("audit-password-123")
      await page.getByRole("button", { name: "Sign In to Workspace" }).click()
      await page.waitForURL(/\/admin$/, { timeout: 30_000 })
    }

    await expect(page.getByRole("heading", { name: new RegExp("Welcome, " + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })).toBeVisible({
      timeout: 30_000,
    })

    const org = await db.organization.findUnique({ where: { slug } })
    expect(org).not.toBeNull()
    expect(org?.status).toBe("active")
    const subscription = await db.subscription.findFirst({
      where: { referenceId: org!.id },
    })
    expect(subscription?.status).toBe("trialing")
    const member = await db.member.findFirst({
      where: { organizationId: org!.id },
      include: { user: true },
    })
    expect(member?.user.email).toBe(email)
    expect(member?.roles).toContain("Admin")
    expect(member?.isActive).toBe(true)
  })

  test("tenant signup creates an inactive account until an admin approves it", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000)
    const name = "Audit Kitchen User"
    const email = unique("kitchen-signup") + "@audit.test"

    await page.goto(STORE + "/signup")
    await expect(page.getByRole("heading", { name: "Join Workspace" })).toBeVisible()

    await page.getByRole("button", { name: /Kitchen/ }).click()
    await page.locator("#name").fill(name)
    await page.locator("#email").fill(email)
    await page.locator("#password").fill("audit-password-123")
    await page.getByRole("button", { name: "Create Account & Join" }).click()
    await page.waitForURL(/\/login$/, { timeout: 20_000 })

    const org = await db.organization.findUnique({ where: { slug: "e2e-bistro" } })
    const user = await db.user.findUnique({ where: { email } })
    expect(user?.name).toBe(name)
    const member = await db.member.findFirst({
      where: { organizationId: org!.id, userId: user!.id },
    })
    expect(member?.roles).toEqual(["Kitchen"])
    expect(member?.isActive).toBe(false)

    // Duplicate signup is blocked.
    await page.goto(STORE + "/signup")
    await page.locator("#name").fill(name)
    await page.locator("#email").fill(email)
    await page.locator("#password").fill("audit-password-123")
    await page.getByRole("button", { name: "Create Account & Join" }).click()
    await expect(page.getByText(/already registered|already exists/i).first()).toBeVisible({
      timeout: 20_000,
    })

    // The pending user can authenticate but cannot open the panel.
    await page.goto(STORE + "/login")
    await page.locator("#email").fill(email)
    await page.locator("#password").fill("audit-password-123")
    await page.getByRole("button", { name: "Sign In to Workspace" }).click()
    await page.waitForURL(/\/pending-approval$/, { timeout: 30_000 })
    await expect(
      page.getByRole("heading", { name: "Your account is pending approval" }),
    ).toBeVisible()

    // An Admin approves the account from Staff roles.
    const adminContext = await browser.newContext()
    const adminPage = await adminContext.newPage()
    await signIn(adminPage, ADMIN)
    await adminPage.goto(STORE + "/admin/roles")
    const memberRow = adminPage.getByRole("row").filter({ hasText: email })
    await expect(memberRow.getByText("Pending", { exact: true })).toBeVisible()
    const [approved] = await Promise.all([
      adminPage.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      memberRow.getByRole("button", { name: "Approve" }).click(),
    ])
    expect(approved.status()).toBe(200)
    await adminContext.close()

    // After approval a fresh sign-in opens the Kitchen panel.
    await page.context().clearCookies()
    await signIn(page, email, "audit-password-123")
    await page.goto(STORE + "/kitchen")
    await expect(page.getByRole("heading", { name: "Kitchen display" })).toBeVisible({
      timeout: 20_000,
    })
  })
})
