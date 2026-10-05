/**
 * Multi-Tenant Database Seed Script
 *
 * Seeds:
 *  - 1 demo workspace organization: "Saffron & Salt" (slug: "saffron-salt")
 *  - 1 active 14-day trial subscription
 *  - 4 demo users with roles:
 *    - Admin:   admin@saffronandsalt.test
 *    - Manager: manager@saffronandsalt.test
 *    - Waiter:  waiter@saffronandsalt.test
 *    - Kitchen: kitchen@saffronandsalt.test
 *  Password for all demo accounts: demo-password-123
 */
import "dotenv/config"
import { randomUUID } from "node:crypto"

import { PrismaClient, RoleType } from "@prisma/client"
import { hashPassword } from "better-auth/crypto"

const prisma = new PrismaClient()
const DEMO_PASSWORD = "demo-password-123"

const DEMO_USERS: {
  email: string
  name: string
  roles: RoleType[]
}[] = [
  {
    email: "admin@saffronandsalt.test",
    name: "Riley Davis (Admin)",
    roles: [RoleType.Admin],
  },
  {
    email: "manager@saffronandsalt.test",
    name: "Marco Silva (Manager)",
    roles: [RoleType.Manager],
  },
  {
    email: "waiter@saffronandsalt.test",
    name: "Sara Chen (Waiter)",
    roles: [RoleType.Waiter],
  },
  {
    email: "kitchen@saffronandsalt.test",
    name: "Jaden Brooks (Kitchen)",
    roles: [RoleType.Kitchen],
  },
]

async function seed() {
  console.log("🌱 Seeding multi-tenant workspace & role users...")

  // 1. Demo users first — Organization.ownerId requires the owner to exist.
  const users = new Map<string, { id: string }>()
  for (const demo of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: { name: demo.name },
      create: {
        id: randomUUID(),
        email: demo.email,
        name: demo.name,
        emailVerified: true,
      },
    })
    users.set(demo.email, user)
  }

  // 2. Demo Workspace Organization (owned by the Admin demo user)
  const owner = users.get("admin@saffronandsalt.test")!
  const org = await prisma.organization.upsert({
    where: { slug: "saffron-salt" },
    update: { status: "active", ownerId: owner.id },
    create: {
      slug: "saffron-salt",
      name: "Saffron & Salt",
      status: "active",
      defaultCurrency: "USD",
      timezone: "America/Los_Angeles",
      ownerId: owner.id,
    },
  })

  // 3. Demo 14-day trial subscription
  const trialStart = new Date()
  const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)

  const existingSub = await prisma.subscription.findFirst({
    where: { referenceId: org.id },
  })

  const trialData = {
    plan: "Growth" as const,
    status: "trialing" as const,
    trialStart,
    trialEnd,
    periodStart: trialStart,
    periodEnd: trialEnd,
  }

  if (existingSub) {
    // Re-running the seed refreshes the demo trial so the tenant never sits
    // permanently in a lapsed state.
    await prisma.subscription.update({
      where: { id: existingSub.id },
      data: trialData,
    })
  } else {
    await prisma.subscription.create({
      data: { referenceId: org.id, ...trialData },
    })
  }

  // 4. Credentials + membership for every demo user
  for (const demo of DEMO_USERS) {
    const user = users.get(demo.email)!

    // Per-user hash (not one shared hash) so identical passwords don't
    // produce identical hashes across rows.
    const hashedPassword = await hashPassword(DEMO_PASSWORD)

    const existingAccount = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    })

    if (existingAccount) {
      // Repair the credential so the documented demo password always works.
      await prisma.account.update({
        where: { id: existingAccount.id },
        data: { password: hashedPassword },
      })
    } else {
      await prisma.account.create({
        data: {
          id: randomUUID(),
          accountId: user.id,
          providerId: "credential",
          userId: user.id,
          password: hashedPassword,
        },
      })
    }

    await prisma.member.upsert({
      where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
      update: {
        isActive: true,
        roles: demo.roles,
        role: demo.roles.includes(RoleType.Admin) ? "owner" : "member",
      },
      create: {
        id: randomUUID(),
        organizationId: org.id,
        userId: user.id,
        isActive: true,
        role: demo.roles.includes(RoleType.Admin) ? "owner" : "member",
        roles: demo.roles,
      },
    })
  }

  console.log("✅ Seed completed successfully!")
  console.log("   Workspace: saffron-salt (http://saffron-salt.localhost:3000)")
  console.log("   Password for all accounts: demo-password-123")
  console.log("   Accounts: admin@saffronandsalt.test, manager@saffronandsalt.test, waiter@saffronandsalt.test, kitchen@saffronandsalt.test")
}

seed()
  .catch((e) => {
    console.error("❌ Seed failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
