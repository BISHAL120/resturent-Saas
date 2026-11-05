import { expect, test } from "@playwright/test"

import {
  ADMIN,
  STORE,
  WAITER,
  createGuestOrder,
  db,
  e2eOrg,
  getMenuItem,
  openAdmin,
  openKitchen,
  openManager,
  openWaiter,
  restoreE2ESubscription,
  setE2ESubscription,
  signIn,
  unique,
} from "./helpers"

test.describe("Access control and tenant isolation", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("unauthenticated panel visits redirect to the tenant login", async ({ page }) => {
    for (const role of ["admin", "manager", "waiter", "kitchen"]) {
      await page.context().clearCookies()
      await page.goto(STORE + "/" + role)
      await expect(page).toHaveURL(new RegExp("/login\\?next=/" + role + "$"), {
        timeout: 20_000,
      })
      await expect(page.getByRole("heading", { name: "Staff Login" })).toBeVisible()
    }
  })

  test("each role is confined to its own panel, while Admin is a superuser", async ({ page }) => {
    await openWaiter(page)
    for (const path of ["/admin", "/manager", "/kitchen"]) {
      await page.goto(STORE + path)
      await expect(page).toHaveURL(/\/waiter$/, { timeout: 20_000 })
    }

    await page.context().clearCookies()
    await openManager(page)
    for (const path of ["/admin", "/waiter", "/kitchen"]) {
      await page.goto(STORE + path)
      await expect(page).toHaveURL(/\/manager$/, { timeout: 20_000 })
    }

    await page.context().clearCookies()
    await openKitchen(page)
    for (const path of ["/admin", "/manager", "/waiter"]) {
      await page.goto(STORE + path)
      await expect(page).toHaveURL(/\/kitchen$/, { timeout: 20_000 })
    }

    await page.context().clearCookies()
    await openAdmin(page)
    await page.goto(STORE + "/manager")
    await expect(page.getByRole("heading", { name: "Service overview" })).toBeVisible()
    await page.goto(STORE + "/waiter")
    await expect(page.getByRole("heading", { name: "Floor" })).toBeVisible()
    await page.goto(STORE + "/kitchen")
    await expect(page.getByRole("heading", { name: "Kitchen display" })).toBeVisible()
  })

  test("API endpoints enforce authentication and role checks", async ({ request, page }) => {
    const unauth = await request.get(STORE + "/api/v1/admin/orders")
    expect(unauth.status()).toBe(401)
    const unauthBody = (await unauth.json()) as { error: { code: string } }
    expect(unauthBody.error.code).toBe("UNAUTHENTICATED")

    await signIn(page, WAITER)
    const waiterAdmin = await page.request.get(STORE + "/api/v1/admin/orders")
    expect(waiterAdmin.status()).toBe(403)
    const waiterBody = (await waiterAdmin.json()) as { error: { code: string } }
    expect(waiterBody.error.code).toBe("FORBIDDEN")

    const waiterKitchen = await page.request.get(STORE + "/api/v1/kitchen/tickets")
    expect(waiterKitchen.status()).toBe(403)

    const waiterMenu = await page.request.get(STORE + "/api/v1/waiter/menu")
    expect(waiterMenu.status()).toBe(200)
  })

  test("a user from another workspace cannot access this tenant's panels", async ({ page }) => {
    const admin = await db.user.findUnique({ where: { email: ADMIN } })
    if (!admin) throw new Error("Admin fixture missing")
    const other = await db.organization.create({
      data: {
        name: "Other Tenant",
        slug: unique("other-tenant"),
        ownerId: admin.id,
        status: "active",
        updatedAt: new Date(),
      },
    })
    const otherLogin = "http://" + other.slug + ".localhost:3100/login"

    try {
      await page.goto(otherLogin)
      await page.locator("#email").fill(ADMIN)
      await page.locator("#password").fill("e2e-password-123")
      await page.getByRole("button", { name: "Sign In to Workspace" }).click()
      await page.waitForURL(/\/forbidden$/, { timeout: 30_000 })
      await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible()

      await page.context().clearCookies()
      await page.goto(otherLogin)
      await page.locator("#email").fill(WAITER)
      await page.locator("#password").fill("e2e-password-123")
      await page.getByRole("button", { name: "Sign In to Workspace" }).click()
      await page.waitForURL(/\/forbidden$/, { timeout: 30_000 })
      await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible()
    } finally {
      await db.organization.delete({ where: { id: other.id } })
    }
  })

  test("an inactive member is sent to the pending-approval screen", async ({ page }) => {
    const org = await e2eOrg()
    const waiter = await db.user.findUnique({ where: { email: WAITER } })
    if (!waiter) throw new Error("Waiter fixture missing")
    await openWaiter(page)

    try {
      await db.member.updateMany({
        where: { organizationId: org.id, userId: waiter.id },
        data: { isActive: false },
      })
      await page.goto(STORE + "/waiter")
      await expect(page).toHaveURL(/\/pending-approval$/, { timeout: 20_000 })
      await expect(
        page.getByRole("heading", { name: "Your account is pending approval" }),
      ).toBeVisible()
    } finally {
      await db.member.updateMany({
        where: { organizationId: org.id, userId: waiter.id },
        data: { isActive: true },
      })
    }
  })

  test("a session rebound to another tenant is forcibly logged out", async ({ page }) => {
    const admin = await db.user.findUnique({ where: { email: ADMIN } })
    if (!admin) throw new Error("Admin fixture missing")
    const other = await db.organization.create({
      data: {
        name: "Other Tenant",
        slug: "other-tenant-" + Date.now().toString(36),
        ownerId: admin.id,
        status: "active",
        updatedAt: new Date(),
      },
    })

    try {
      await openAdmin(page)
      await db.session.updateMany({
        where: { userId: admin.id },
        data: { activeOrganizationId: other.id },
      })

      await page
        .goto(STORE + "/admin", { waitUntil: "domcontentloaded" })
        .catch(() => {})
      await expect(page).toHaveURL(/\/login\?switch=1&next=%2Fadmin$/, {
        timeout: 20_000,
      })
      await expect(
        page.getByText(/belongs to a different workspace/i),
      ).toBeVisible()
      await expect(
        page.getByRole("button", { name: "Sign In to Workspace" }),
      ).toBeEnabled({ timeout: 10_000 })

      // The old host session is gone; a retry is a plain login redirect.
      await page.goto(STORE + "/admin")
      await expect(page).toHaveURL(/\/login\?next=\/admin$/, { timeout: 20_000 })
    } finally {
      await db.session.deleteMany({ where: { userId: admin.id } })
      await db.organization.delete({ where: { id: other.id } })
    }
  })

  test("a lapsed subscription blocks non-admins but keeps the Admin in", async ({ page }) => {
    try {
      await openWaiter(page)
      await setE2ESubscription("canceled", { periodEnd: new Date(Date.now() - 86_400_000) })
      await page.goto(STORE + "/waiter")
      await expect(page).toHaveURL(/\/subscription-inactive$/, { timeout: 20_000 })
      await expect(page.getByRole("heading", { name: "Subscription inactive" })).toBeVisible()

      await page.context().clearCookies()
      await openAdmin(page)
      await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible()
    } finally {
      await restoreE2ESubscription()
    }

    await page.context().clearCookies()
    await openWaiter(page)
    await expect(page.getByRole("heading", { name: "Floor" })).toBeVisible()
  })

  test("guest tracking tokens are tenant-scoped and direct /tenant paths are blocked", async ({
    page,
  }) => {
    const item = await getMenuItem("E2E Curry")
    const { order, trackingToken } = await createGuestOrder(page.request, {
      items: [{ menuItemId: item.id, quantity: 1 }],
    })
    const admin = await db.user.findUnique({ where: { email: ADMIN } })
    if (!admin) throw new Error("Admin fixture missing")
    const other = await db.organization.create({
      data: {
        name: "Token Tenant",
        slug: unique("token-tenant"),
        ownerId: admin.id,
        status: "active",
        updatedAt: new Date(),
      },
    })

    try {
      const correct = await page.request.get(
        STORE + "/api/v1/storefront/orders/" + order.publicReference,
        { headers: { "x-order-token": trackingToken } },
      )
      expect(correct.status()).toBe(200)

      const crossTenant = await page.request.get(
        "http://" +
          other.slug +
          ".localhost:3100/api/v1/storefront/orders/" +
          order.publicReference,
        { headers: { "x-order-token": trackingToken } },
      )
      expect(crossTenant.status()).toBe(404)

      const directTenantPath = await page.request.get(
        "http://localhost:3100/tenant/e2e-bistro",
      )
      expect(directTenantPath.status()).toBe(404)
    } finally {
      await db.organization.delete({ where: { id: other.id } })
    }
  })

  test("a suspended workspace closes the staff panels", async ({ page }) => {
    const org = await e2eOrg()
    await openAdmin(page)
    try {
      await db.organization.update({ where: { id: org.id }, data: { status: "suspended" } })
      expect((await db.organization.findUnique({ where: { id: org.id } }))?.status).toBe(
        "suspended",
      )
      await page.goto(STORE + "/admin/settings?audit=suspended-" + Date.now())
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible({
        timeout: 20_000,
      })
      await expect(page.getByText("404")).toBeVisible()
      await expect(page.getByRole("heading", { name: /Settings/ })).toHaveCount(0)
    } finally {
      await db.organization.update({ where: { id: org.id }, data: { status: "active" } })
    }

    await openAdmin(page)
    await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible()
  })
})
