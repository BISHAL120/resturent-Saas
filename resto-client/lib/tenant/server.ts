/**
 * Server-side tenant + authorization data access layer.
 *
 * `proxy.ts` resolves the tenant from the Host and forwards it as a request
 * header, but performs no authorization of its own. Everything here is the
 * *secure* check: always a fresh DB read, called from each role layout and
 * from every mutating server action. Never rely on the proxy alone.
 */
import "server-only"

import { cache } from "react"

import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { isSubscriptionActive, pickCurrentSubscription } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import {
  dashboardPathFor,
  hasRole,
  homePathFor,
  normalizeRoles,
  type RoleName,
} from "@/lib/rbac"
import { TENANT_HEADER, tenantSlugFromHost } from "@/lib/tenant/domain"

/**
 * Tenant slug for the current request. Prefers the header the proxy sets
 * (it strips any client-sent copy); falls back to parsing Host for code
 * paths the proxy matcher skips.
 */
export async function getTenantSlug(): Promise<string | null> {
  const h = await headers()
  return h.get(TENANT_HEADER) || tenantSlugFromHost(h.get("host"))
}

export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() })
})

export type TenantOrg = {
  id: string
  name: string
  slug: string
  status: string
  /** Tenant branding — consumed by the storefront theme (validated there). */
  logoUrl: string | null
  primaryColor: string | null
  subscription: {
    plan: string
    status: string
    trialEnd: Date | null
    periodEnd: Date | null
  } | null
}

/** Organization (+ latest subscription) for a slug — memoized per request. */
export const getTenantBySlug = cache(async (slug: string): Promise<TenantOrg | null> => {
  const org = await prisma.organization.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      deletedAt: true,
      logoUrl: true,
      primaryColor: true,
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { plan: true, status: true, trialEnd: true, periodEnd: true },
      },
    },
  })
  if (!org || org.deletedAt) return null
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    status: org.status,
    logoUrl: org.logoUrl,
    primaryColor: org.primaryColor,
    subscription: pickCurrentSubscription(org.subscriptions),
  }
})

export type TenantContext = {
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>
  tenant: TenantOrg
  member: { id: string; roles: string[]; role: string }
}

type MemberRecord = {
  id: string
  roles: string[]
  role: string
  isActive: boolean
}

async function findMemberRecord(
  organizationId: string,
  userId: string,
): Promise<MemberRecord | null> {
  return prisma.member.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { id: true, roles: true, role: true, isActive: true },
  })
}

function redirectToTenantSwitch(next: string): never {
  redirect(`/api/auth/force-signout?next=${encodeURIComponent(next)}`)
}

/**
 * Resolve session + tenant + membership for the current request, or
 * redirect: no tenant → apex, no session → /login, not a member → /forbidden.
 */
export const requireTenantMember = cache(async (): Promise<TenantContext> => {
  const session = await getSession()
  if (!session) redirect("/login")

  const slug = await getTenantSlug()
  let tenant: TenantOrg | null = null

  if (slug) {
    tenant = await getTenantBySlug(slug)
  } else {
    // Local dev fallback when not using subdomains (e.g. localhost:3000/admin)
    const orgId = session.session.activeOrganizationId
    const memberRecord = await prisma.member.findFirst({
      where: orgId ? { organizationId: orgId, userId: session.user.id } : { userId: session.user.id },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            deletedAt: true,
            logoUrl: true,
            primaryColor: true,
            subscriptions: {
              orderBy: { createdAt: "desc" },
              take: 5,
              select: { plan: true, status: true, trialEnd: true, periodEnd: true },
            },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    if (memberRecord?.organization && !memberRecord.organization.deletedAt) {
      tenant = {
        id: memberRecord.organization.id,
        name: memberRecord.organization.name,
        slug: memberRecord.organization.slug,
        status: memberRecord.organization.status,
        logoUrl: memberRecord.organization.logoUrl,
        primaryColor: memberRecord.organization.primaryColor,
        subscription: pickCurrentSubscription(memberRecord.organization.subscriptions),
      }
    }
  }

  if (!tenant) redirect("/")

  const member = await findMemberRecord(tenant.id, session.user.id)
  if (!member) redirect("/forbidden")

  if (session.session.activeOrganizationId !== tenant.id) {
    redirectToTenantSwitch("/admin")
  }

  if (!member.isActive) redirect("/pending-approval")

  return { session, tenant, member }
})

/**
 * Gate a dashboard / action on a role: `member.roles.includes(role)`.
 * Non-admins are also blocked when the subscription has lapsed; admins
 * stay in so they can fix billing.
 */
export async function requireRole(role: RoleName): Promise<TenantContext> {
  const ctx = await requireTenantMember()

  if (!hasRole(ctx.member.roles, role)) redirect("/forbidden")
  if (ctx.tenant.status !== "active") redirect("/subscription-inactive")
  if (role !== "Admin" && !isSubscriptionActive(ctx.tenant.subscription)) {
    redirect("/subscription-inactive")
  }
  return ctx
}

export type PanelContext = {
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>
  tenant: TenantOrg
  member: { id: string; roles: RoleName[]; role: string }
}

/**
 * The single authorization path for the four role layouts. The tenant comes
 * from the route params (the proxy rewrite target); nothing is trusted from
 * the client beyond the session cookie.
 */
export async function requirePanel(
  role: RoleName,
  slug: string,
): Promise<PanelContext> {
  const session = await getSession()
  if (!session) {
    redirect(`/login?next=${dashboardPathFor(role)}`)
  }

  const tenant = await getTenantBySlug(slug.toLowerCase())
  if (!tenant || tenant.status !== "active") redirect("/login")

  const member = await findMemberRecord(tenant.id, session.user.id)
  if (!member) redirect("/forbidden")

  if (session.session.activeOrganizationId !== tenant.id) {
    redirectToTenantSwitch(dashboardPathFor(role))
  }

  if (!member.isActive) redirect("/pending-approval")

  const roles = normalizeRoles(member.roles)
  const isAdmin = roles.includes("Admin")
  const allowed = isAdmin || roles.includes(role)

  if (!allowed) {
    const home = homePathFor(roles)
    redirect(home && home !== dashboardPathFor(role) ? home : "/forbidden")
  }

  if (
    role !== "Admin" &&
    !isAdmin &&
    !isSubscriptionActive(tenant.subscription)
  ) {
    redirect("/subscription-inactive")
  }

  return {
    session,
    tenant,
    member: { id: member.id, roles, role: member.role },
  }
}
