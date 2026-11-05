import { randomUUID } from "node:crypto"

import { expect, test } from "@playwright/test"
import { hashPassword } from "better-auth/crypto"

import {
  ADMIN,
  STORE,
  createCustomerRecord,
  db,
  e2eOrg,
  openAdmin,
  signIn,
  unique,
} from "./helpers"

test.describe("Admin customers, employees, roles and invitations", () => {
  test.afterAll(async () => {
    await db.$disconnect()
  })

  test("admin can search and edit a customer profile", async ({ page }) => {
    const name = unique("Audit Customer")
    const customer = await createCustomerRecord(name)

    await openAdmin(page)
    await page.goto(STORE + "/admin/customers")
    await expect(page.getByRole("heading", { name: "Customers", level: 1 })).toBeVisible()
    await expect(page.getByText(name)).toBeVisible()

    await page.getByLabel("Search customers").fill(name)
    await page.getByRole("button", { name: "Search" }).click()
    await expect(page.getByText(name)).toBeVisible()

    await page.getByLabel("Search customers").fill("no-such-customer-zzz")
    await page.getByRole("button", { name: "Search" }).click()
    await expect(page.getByText("No customers match")).toBeVisible()
    await page.getByRole("button", { name: "Clear" }).click()

    const row = page.getByRole("row").filter({ hasText: name })
    await row.getByRole("button", { name: "Edit" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#customer-name").fill(name + " VIP")
    await dialog.locator("#customer-notes").fill("Prefers window seat")
    await dialog.getByLabel("Marketing consent").check()
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(page.getByText(name + " VIP")).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText("Opted in")).toBeVisible()

    await expect
      .poll(async () => {
        const updated = await db.customer.findUnique({ where: { id: customer.id } })
        return updated?.name
      })
      .toBe(name + " VIP")
    const updated = await db.customer.findUnique({ where: { id: customer.id } })
    expect(updated?.notes).toBe("Prefers window seat")
    expect(updated?.marketingOptIn).toBe(true)
  })

  test("admin can create, deactivate, reactivate and delete an employee", async ({ page }) => {
    const name = unique("Audit Employee")

    await openAdmin(page)
    await page.goto(STORE + "/admin/employees")
    await expect(page.getByRole("heading", { name: "Employees", level: 1 })).toBeVisible()

    await page.getByRole("button", { name: "Add employee" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.locator("#employee-name").fill(name)
    await dialog.locator("#employee-role").fill("Head Waiter")
    await dialog.locator("#employee-email").fill(unique("employee") + "@audit.test")
    await dialog.locator("#employee-type").selectOption("part_time")
    await dialog.getByRole("button", { name: "Add employee" }).click()

    const row = page.getByRole("row").filter({ hasText: name })
    await expect(row).toBeVisible()
    await expect(row.getByText("Head Waiter")).toBeVisible()
    await expect(row.getByText("part time")).toBeVisible()

    await row.getByRole("button", { name: "Deactivate" }).click()
    await expect(row.getByText("inactive")).toBeVisible({ timeout: 10_000 })
    await expect
      .poll(async () => {
        const record = await db.employee.findFirst({ where: { name } })
        return record?.status
      })
      .toBe("inactive")

    await row.getByRole("button", { name: "Activate" }).click()
    await expect(row.getByText("active")).toBeVisible({ timeout: 10_000 })

    await row.getByRole("button", { name: "Delete" }).click()
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Delete employee record?" })).toBeVisible()
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
    await expect(page.getByText(name)).toHaveCount(0, { timeout: 10_000 })
    await expect.poll(async () => db.employee.count({ where: { name } })).toBe(0)
  })

  test("staff roles can be granted and the last Admin cannot be demoted", async ({ page }) => {
    const org = await e2eOrg()
    const email = unique("role-member") + "@audit.test"
    const userId = randomUUID()
    await db.user.create({
      data: {
        id: userId,
        name: "Role Member",
        email,
        emailVerified: true,
        updatedAt: new Date(),
      },
    })
    await db.member.create({
      data: {
        id: randomUUID(),
        organizationId: org.id,
        userId,
        role: "member",
        roles: ["Waiter"],
        isActive: true,
      },
    })

    await openAdmin(page)
    await page.goto(STORE + "/admin/roles")
    await expect(page.getByRole("heading", { name: "User Roles & Access Control" })).toBeVisible()
    await expect(page.getByText(email)).toBeVisible()

    const memberRow = page.getByRole("row").filter({ hasText: email })
    const [grant] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      memberRow.getByRole("button", { name: /Manager/ }).click(),
    ])
    expect(grant.status()).toBe(200)
    await expect
      .poll(async () => {
        const member = await db.member.findFirst({ where: { organizationId: org.id, userId } })
        return member?.roles
      })
      .toEqual(["Manager", "Waiter"])

    const [removeWaiter] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      memberRow.getByRole("button", { name: /Waiter/ }).click(),
    ])
    expect(removeWaiter.status()).toBe(200)
    await expect
      .poll(async () => {
        const member = await db.member.findFirst({ where: { organizationId: org.id, userId } })
        return member?.roles
      })
      .toEqual(["Manager"])

    // Give the Admin a second role so removing Admin is not blocked by the
    // "at least one role" client guard; the last-Admin guard must reject it.
    const adminRow = page.getByRole("row").filter({ hasText: ADMIN })
    const [managerGrant] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      adminRow.getByRole("button", { name: /Manager/ }).click(),
    ])
    expect(managerGrant.status()).toBe(200)

    const [lastAdmin] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      adminRow.getByTitle("Click to remove Admin role").click(),
    ])
    expect(lastAdmin.status()).toBe(409)
    const adminMember = await db.member.findFirst({
      where: { organizationId: org.id, user: { email: ADMIN } },
    })
    expect(adminMember?.roles).toContain("Admin")
    expect(await db.member.count({ where: { organizationId: org.id } })).toBeGreaterThan(0)

    // Restore the admin's original single-role state.
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      adminRow.getByRole("button", { name: /Manager/ }).click(),
    ])
  })

  test("customer list loads more than one page", async ({ page }) => {
    const org = await e2eOrg()
    const prefix = unique("Page Customer")
    await db.customer.createMany({
      data: Array.from({ length: 30 }).map((_, index) => ({
        organizationId: org.id,
        name: prefix + " " + String(index).padStart(2, "0"),
        phone: "+1-555-" + String(2000000 + index),
        email: unique("page-customer") + "-" + index + "@audit.test",
        visitorId: unique("page-visitor") + "-" + index,
        updatedAt: new Date(),
      })),
    })

    try {
      await openAdmin(page)
      await page.goto(STORE + "/admin/customers")
      await page.getByLabel("Search customers").fill(prefix)
      await page.getByRole("button", { name: "Search" }).click()
      await expect(page.getByRole("row").filter({ hasText: prefix })).toHaveCount(25, {
        timeout: 15_000,
      })
      await page.getByRole("button", { name: "Load more" }).click()
      await expect(page.getByRole("row").filter({ hasText: prefix })).toHaveCount(30, {
        timeout: 15_000,
      })
      await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0)
    } finally {
      await db.customer.deleteMany({ where: { name: { startsWith: prefix } } })
    }
  })

  test("invitations can be created, listed and revoked", async ({ page }) => {
    const email = unique("invite") + "@audit.test"

    await openAdmin(page)
    await page.goto(STORE + "/admin/roles")
    await expect(page.getByRole("heading", { name: "Pending invitations" })).toBeVisible()

    await page.getByLabel("Invite email").fill(email)
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/v1/admin/invitations"),
      ),
      page.getByRole("button", { name: "Invite", exact: true }).click(),
    ])
    expect(created.status()).toBe(201)
    await expect(page.getByText(email)).toBeVisible()
    const invitation = await db.invitation.findFirst({ where: { email } })
    expect(invitation?.status).toBe("pending")

    const invitationRow = page.getByRole("listitem").filter({ hasText: email })
    const [revoked] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          response.url().includes("/api/v1/admin/invitations/"),
      ),
      invitationRow.getByRole("button", { name: "Revoke" }).click(),
    ])
    expect(revoked.status()).toBe(200)
    await expect(page.getByRole("listitem").filter({ hasText: email })).toHaveCount(0, {
      timeout: 10_000,
    })
    expect(await db.invitation.count({ where: { email } })).toBe(0)
  })

  test("an invited user can accept the invitation and be granted access by an Admin", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const org = await e2eOrg()
    const email = unique("invitee") + "@audit.test"
    const password = "audit-password-123"

    await openAdmin(page)
    await page.goto(STORE + "/admin/roles")
    await page.getByLabel("Invite email").fill(email)
    const [created] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/v1/admin/invitations"),
      ),
      page.getByRole("button", { name: "Invite", exact: true }).click(),
    ])
    expect(created.status()).toBe(201)

    const invitation = await db.invitation.findFirst({ where: { email } })
    expect(invitation).not.toBeNull()

    // Create the invited account without workspace membership.
    const userId = randomUUID()
    await db.user.create({
      data: {
        id: userId,
        name: "Invited Person",
        email,
        emailVerified: true,
        updatedAt: new Date(),
      },
    })
    await db.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: await hashPassword(password),
        updatedAt: new Date(),
      },
    })

    await page.context().clearCookies()
    await signIn(page, email, password)
    await page.goto(STORE + "/invitations/accept?id=" + invitation!.id)
    await page.waitForURL(/\/forbidden$/, { timeout: 30_000 })
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible()

    const member = await db.member.findFirst({
      where: { organizationId: org.id, userId },
    })
    expect(member).not.toBeNull()
    expect(member?.isActive).toBe(true)
    expect(member?.roles).toEqual([])

    // Admin grants the new member a role.
    await page.context().clearCookies()
    await signIn(page, ADMIN)
    await page.goto(STORE + "/admin/roles")
    const newRow = page.getByRole("row").filter({ hasText: email })
    await expect(newRow).toBeVisible()
    const [grant] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "PATCH" &&
          response.url().includes("/api/v1/admin/members/"),
      ),
      newRow.getByRole("button", { name: /Waiter/ }).click(),
    ])
    expect(grant.status()).toBe(200)
    await expect
      .poll(async () => {
        const updated = await db.member.findFirst({
          where: { organizationId: org.id, userId },
        })
        return updated?.roles
      })
      .toEqual(["Waiter"])
  })
})
