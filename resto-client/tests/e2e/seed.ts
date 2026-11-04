import { PrismaClient } from "@prisma/client"

import { auth } from "../../lib/auth"

const prisma = new PrismaClient()

const ADMIN_EMAIL = "e2e-admin@e2e.test"
const WAITER_EMAIL = "e2e-waiter@e2e.test"
const KITCHEN_EMAIL = "e2e-kitchen@e2e.test"
const MANAGER_EMAIL = "e2e-manager@e2e.test"
const PASSWORD = "e2e-password-123"
export const E2E_SLUG = "e2e-bistro"

async function ensureUser(email: string, name: string) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) return existing
  const result = await auth.api.signUpEmail({
    body: { email, password: PASSWORD, name },
  })
  if (!result?.user) throw new Error("Could not create " + email)
  return result.user
}

export async function seedE2E(): Promise<void> {
  await prisma.organization.deleteMany({ where: { slug: E2E_SLUG } })
  await prisma.user.deleteMany({ where: { email: { endsWith: "@e2e.test" } } })

  const admin = await ensureUser(ADMIN_EMAIL, "E2E Admin")
  const waiter = await ensureUser(WAITER_EMAIL, "E2E Waiter")
  const kitchen = await ensureUser(KITCHEN_EMAIL, "E2E Kitchen")
  const manager = await ensureUser(MANAGER_EMAIL, "E2E Manager")

  const org = await prisma.organization.create({
    data: {
      name: "E2E Bistro",
      slug: E2E_SLUG,
      ownerId: admin.id,
      timezone: "UTC",
      defaultCurrency: "USD",
      updatedAt: new Date(),
    },
  })

  await prisma.subscription.create({
    data: {
      referenceId: org.id,
      plan: "Growth",
      status: "active",
      periodStart: new Date(),
      periodEnd: new Date(Date.now() + 30 * 24 * 3600_000),
      updatedAt: new Date(),
    },
  })

  await prisma.member.createMany({
    data: [
      {
        id: "e2e-member-admin",
        organizationId: org.id,
        userId: admin.id,
        role: "owner",
        roles: ["Admin"],
        isActive: true,
      },
      {
        id: "e2e-member-waiter",
        organizationId: org.id,
        userId: waiter.id,
        role: "member",
        roles: ["Waiter"],
        isActive: true,
      },
      {
        id: "e2e-member-kitchen",
        organizationId: org.id,
        userId: kitchen.id,
        role: "member",
        roles: ["Kitchen"],
        isActive: true,
      },
      {
        id: "e2e-member-manager",
        organizationId: org.id,
        userId: manager.id,
        role: "member",
        roles: ["Manager"],
        isActive: true,
      },
    ],
  })

  const branch = await prisma.branch.create({
    data: {
      organizationId: org.id,
      name: "E2E Main",
      timezone: "UTC",
      currency: "USD",
      taxRateBps: 0,
      serviceChargeBps: 0,
      acceptingOrders: true,
      updatedAt: new Date(),
    },
  })

  await prisma.table.create({
    data: {
      organizationId: org.id,
      branchId: branch.id,
      label: "Table 1",
      zone: "Main",
      seats: 4,
      updatedAt: new Date(),
    },
  })

  const category = await prisma.menuCategory.create({
    data: { organizationId: org.id, name: "Mains", slug: "mains" },
    select: { id: true },
  })

  await prisma.menuItem.create({
    data: {
      organizationId: org.id,
      categoryId: category.id,
      name: "E2E Curry",
      description: "Seeded for end-to-end tests",
      priceMinor: 1200,
      station: "Grill",
      available: true,
    },
  })

  await prisma.$disconnect()
}