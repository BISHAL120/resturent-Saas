import { randomUUID } from "node:crypto"

import { PrismaClient } from "@prisma/client"
import { expect, type APIRequestContext, type Page } from "@playwright/test"

export const APEX = "http://localhost:3100"
export const STORE = "http://e2e-bistro.localhost:3100"
export const PASSWORD = "e2e-password-123"
export const ADMIN = "e2e-admin@e2e.test"
export const MANAGER = "e2e-manager@e2e.test"
export const WAITER = "e2e-waiter@e2e.test"
export const KITCHEN = "e2e-kitchen@e2e.test"
export const DEMO_ADMIN = "admin@saffronandsalt.test"

export const db = new PrismaClient({ log: [] })

export function unique(prefix: string): string {
  return (
    prefix +
    "-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 7)
  )
}

export async function e2eOrg() {
  const org = await db.organization.findUnique({ where: { slug: "e2e-bistro" } })
  if (!org) throw new Error("E2E workspace is not seeded")
  return org
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto(STORE + "/login")
  await page.locator("#email").fill(email)
  await page.locator("#password").fill(password)
  await page.getByRole("button", { name: "Sign In to Workspace" }).click()
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), {
    timeout: 40_000,
  })
  await page.waitForLoadState("domcontentloaded")
}

export async function signOut(page: Page) {
  await page.context().clearCookies()
  await page.goto(STORE + "/login")
}

export async function getMenuItem(name: string) {
  const org = await e2eOrg()
  const item = await db.menuItem.findFirst({
    where: { organizationId: org.id, name },
  })
  if (!item) throw new Error("Menu item not found: " + name)
  return item
}

export async function getTableByLabel(label: string) {
  const org = await e2eOrg()
  const table = await db.table.findFirst({
    where: { organizationId: org.id, label },
  })
  if (!table) throw new Error("Table not found: " + label)
  return table
}

export async function createGuestOrder(
  request: APIRequestContext,
  input: {
    items: Array<{ menuItemId: string; quantity: number }>
    tableId?: string
    guestName?: string
    guestPhone?: string
    note?: string
    offerCode?: string
    idempotencyKey?: string
  },
) {
  const key = input.idempotencyKey ?? randomUUID()
  const { idempotencyKey: _ignored, ...body } = input
  const response = await request.post(STORE + "/api/v1/storefront/orders", {
    headers: {
      "Idempotency-Key": key,
      Origin: STORE,
      "x-forwarded-for": "10.20." + Math.floor(Math.random() * 250) + "." + Math.floor(Math.random() * 250),
    },
    data: body,
  })
  expect(response.status(), "guest order status").toBe(201)
  const payload = (await response.json()) as {
    success: true
    data: {
      order: {
        id: string
        publicReference: string
        status: string
        channel: string
        tableSessionId?: string | null
        totalMinor: number
        currency: string
      }
      trackingToken: string
    }
  }
  return { ...payload.data, idempotencyKey: key }
}

export async function e2eSubscriptionRecord() {
  const org = await e2eOrg()
  return db.subscription.findFirst({
    where: { referenceId: org.id },
    orderBy: { createdAt: "desc" },
  })
}

export async function setE2ESubscription(
  status: "active" | "trialing" | "canceled" | "past_due",
  options?: { trialEnd?: Date; periodEnd?: Date },
) {
  const org = await e2eOrg()
  const subscription = await e2eSubscriptionRecord()
  if (!subscription) throw new Error("E2E subscription is missing")
  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status,
      trialEnd: options?.trialEnd ?? subscription.trialEnd,
      periodEnd: options?.periodEnd ?? subscription.periodEnd,
    },
  })
  return { organizationId: org.id, subscriptionId: subscription.id }
}

export async function restoreE2ESubscription() {
  const org = await e2eOrg()
  const subscription = await e2eSubscriptionRecord()
  if (!subscription) return
  await db.subscription.update({
    where: { id: subscription.id },
    data: {
      status: "active",
      trialEnd: new Date(Date.now() + 14 * 24 * 3600_000),
      periodEnd: new Date(Date.now() + 30 * 24 * 3600_000),
    },
  })
  return org.id
}

export async function createCustomerRecord(name: string) {
  const org = await e2eOrg()
  return db.customer.create({
    data: {
      organizationId: org.id,
      name,
      phone: "+1-555-" + Math.floor(1000000 + Math.random() * 8999999),
      email: unique("customer") + "@audit.test",
      visitorId: unique("visitor"),
      marketingOptIn: false,
      updatedAt: new Date(),
    },
  })
}

export async function customerByEmail(email: string) {
  return db.customer.findFirst({ where: { email } })
}

export async function waitForToast(page: Page, text: string | RegExp) {
  await expect(page.getByText(text).first()).toBeVisible({ timeout: 10_000 })
}

export async function openAdmin(page: Page) {
  await signIn(page, ADMIN)
  await page.goto(STORE + "/admin")
  await expect(page.getByRole("heading", { name: /Welcome, E2E Bistro/ })).toBeVisible({
    timeout: 20_000,
  })
}

export async function openManager(page: Page) {
  await signIn(page, MANAGER)
  await page.goto(STORE + "/manager")
  await expect(page.getByRole("heading", { name: "Service overview" })).toBeVisible({
    timeout: 20_000,
  })
}

export async function openWaiter(page: Page) {
  await signIn(page, WAITER)
  await page.goto(STORE + "/waiter")
  await expect(page.getByRole("heading", { name: "Floor", exact: true })).toBeVisible({
    timeout: 20_000,
  })
}

export async function openKitchen(page: Page) {
  await signIn(page, KITCHEN)
  await page.goto(STORE + "/kitchen")
  await expect(page.getByRole("heading", { name: "Kitchen display" })).toBeVisible({
    timeout: 20_000,
  })
}
