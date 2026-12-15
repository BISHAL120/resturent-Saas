import { randomUUID } from "node:crypto"

import { makeSignature } from "better-auth/crypto"

import { prisma } from "./db"

export type TestTenant = {
  organizationId: string
  slug: string
  userId: string
  cookie: string
}

export async function createUser(input?: {
  email?: string
  name?: string
}): Promise<{ id: string; email: string; name: string }> {
  const id = randomUUID()
  const user = await prisma.user.create({
    data: {
      id,
      email: input?.email ?? "user-" + id.slice(0, 8) + "@test.local",
      name: input?.name ?? "Test User",
      emailVerified: true,
      updatedAt: new Date(),
    },
    select: { id: true, email: true, name: true },
  })
  return user
}

export async function createTenant(input?: {
  slug?: string
  name?: string
  status?: "active" | "inactive" | "suspended"
  subscriptionStatus?: "active" | "trial" | "past_due" | "cancelled" | "expired"
  trialEnd?: Date
  periodStart?: Date
  periodEnd?: Date
  graceEndsAt?: Date
}): Promise<{ organizationId: string; slug: string; ownerId: string }> {
  const owner = await createUser({ email: "owner-" + randomUUID().slice(0, 8) + "@test.local" })
  const slug = input?.slug ?? "acme-" + randomUUID().slice(0, 6)
  const org = await prisma.organization.create({
    data: {
      name: input?.name ?? "Acme Bistro",
      slug,
      status: input?.status ?? "active",
      ownerId: owner.id,
      defaultCurrency: "USD",
      timezone: "UTC",
      updatedAt: new Date(),
    },
    select: { id: true, slug: true },
  })
  const now = new Date()
  const periodStart = input?.periodStart ?? now
  const trialEnd = input?.trialEnd ?? new Date(now.getTime() + 7 * 24 * 3600_000)
  const periodEnd =
    input?.periodEnd ?? new Date(now.getTime() + 30 * 24 * 3600_000)
  const graceBase =
    (input?.subscriptionStatus ?? "active") === "trial" ? trialEnd : periodEnd
  await prisma.subscription.create({
    data: {
      organizationId: org.id,
      planKey: "growth",
      interval: "monthly",
      status: input?.subscriptionStatus ?? "active",
      provider: "manual",
      currency: "USD",
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      trialEndsAt: trialEnd,
      graceEndsAt:
        input?.graceEndsAt ??
        new Date(graceBase.getTime() + 7 * 24 * 3600_000),
      updatedAt: now,
    },
  })
  return { organizationId: org.id, slug: org.slug, ownerId: owner.id }
}

export async function createBranch(
  organizationId: string,
  input?: {
    name?: string
    taxRateBps?: number
    serviceChargeBps?: number
    currency?: "USD" | "BDT"
    deliveryEnabled?: boolean
    deliveryFeeMinor?: number
    deliveryFreeAboveMinor?: number | null
    deliveryMinOrderMinor?: number
    deliveryEtaMinutes?: number | null
  },
): Promise<{ id: string }> {
  return prisma.branch.create({
    data: {
      organizationId,
      name: input?.name ?? "Main Dining",
      timezone: "UTC",
      currency: input?.currency ?? "USD",
      taxRateBps: input?.taxRateBps ?? 825,
      serviceChargeBps: input?.serviceChargeBps ?? 0,
      deliveryEnabled: input?.deliveryEnabled ?? false,
      deliveryFeeMinor: input?.deliveryFeeMinor ?? 0,
      deliveryFreeAboveMinor: input?.deliveryFreeAboveMinor ?? null,
      deliveryMinOrderMinor: input?.deliveryMinOrderMinor ?? 0,
      deliveryEtaMinutes: input?.deliveryEtaMinutes ?? null,
      updatedAt: new Date(),
    },
    select: { id: true },
  })
}

export async function addMember(
  organizationId: string,
  userId: string,
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">,
  options?: { active?: boolean },
): Promise<{ id: string }> {
  return prisma.member.create({
    data: {
      id: randomUUID(),
      organizationId,
      userId,
      roles,
      isActive: options?.active ?? true,
      createdAt: new Date(),
    },
    select: { id: true },
  })
}

/** Creates a tenant, owner user, Admin membership and a signed session cookie. */
export async function createSignedInTenant(input?: {
  slug?: string
  roles?: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">
  active?: boolean
  subscriptionStatus?: "active" | "trial" | "past_due" | "cancelled" | "expired"
  trialEnd?: Date
  periodEnd?: Date
  graceEndsAt?: Date
}): Promise<TestTenant> {
  const tenant = await createTenant({
    slug: input?.slug,
    subscriptionStatus: input?.subscriptionStatus,
    trialEnd: input?.trialEnd,
    periodEnd: input?.periodEnd,
    graceEndsAt: input?.graceEndsAt,
  })
  const roles = input?.roles ?? ["Admin"]
  await addMember(tenant.organizationId, tenant.ownerId, roles, {
    active: input?.active ?? true,
  })
  const cookie = await signInCookie(tenant.ownerId)
  return {
    organizationId: tenant.organizationId,
    slug: tenant.slug,
    userId: tenant.ownerId,
    cookie,
  }
}

export async function signInCookie(
  userId: string,
  options?: { expiresAt?: Date },
): Promise<string> {
  const token = randomUUID()
  const now = new Date()
  await prisma.session.create({
    data: {
      id: randomUUID(),
      token,
      userId,
      expiresAt: options?.expiresAt ?? new Date(now.getTime() + 24 * 3600_000),
      createdAt: now,
      updatedAt: now,
    },
  })
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required for test sessions")
  const signed = token + "." + (await makeSignature(token, secret))
  return "rmp.session_token=" + signed
}

export async function createSession(tenant: TestTenant): Promise<string> {
  return signInCookie(tenant.userId)
}

export async function createInvitation(input: {
  organizationId: string
  email: string
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">
  inviterId: string
  status?: string
  expiresAt?: Date
}): Promise<{ id: string }> {
  return prisma.invitation.create({
    data: {
      id: randomUUID(),
      organizationId: input.organizationId,
      email: input.email,
      roles: input.roles,
      status: input.status ?? "pending",
      inviterId: input.inviterId,
      expiresAt: input.expiresAt ?? new Date(Date.now() + 7 * 24 * 3600_000),
    },
    select: { id: true },
  })
}