/**
 * Server-side tenant + authorization helpers.
 *
 * This app is frontend-only: these helpers call the Express API's context
 * endpoint instead of reading Prisma or Better Auth state in-process.
 */
import "server-only"

import { cache } from "react"

import { redirect } from "next/navigation"

import { ApiClientError } from "@/lib/api/client"
import { expressGet } from "@/lib/api/express"
import { isSubscriptionActive } from "@/lib/plans"
import {
  dashboardPathFor,
  hasRole,
  homePathFor,
  normalizeRoles,
  type RoleName,
} from "@/lib/rbac"

export type TenantOrg = {
  id: string
  name: string
  slug: string
  status: string
  logoUrl?: string | null
  primaryColor: string | null
  subscription: {
    plan: string
    status: string
    trialEnd: string | null
    periodEnd: string | null
  } | null
}

export type AuthedSession = {
  user: {
    id: string
    name: string
    email: string
    image: string | null
  }
  session: {
    id: string
    activeOrganizationId: string
    expiresAt: string
  }
}

type ContextResponse = {
  user: AuthedSession["user"]
  session: AuthedSession["session"]
  tenant: TenantOrg
  member: {
    id: string
    role: string
    roles: string[]
    isActive: boolean
  }
}

export type TenantContext = {
  session: AuthedSession
  tenant: TenantOrg
  member: { id: string; roles: string[]; role: string }
}

export type PanelContext = {
  session: AuthedSession
  tenant: TenantOrg
  member: { id: string; roles: RoleName[]; role: string }
}

const getContext = cache(async (): Promise<ContextResponse> => {
  return expressGet<ContextResponse>("/api/v1/context")
})

export const getTenantBySlug = cache(async (slug: string): Promise<TenantOrg | null> => {
  try {
    const tenant = await expressGet<{
      id: string
      name: string
      slug: string
      status: string
      logoUrl: string | null
      primaryColor: string | null
    }>(`/api/v1/public/tenants/${encodeURIComponent(slug.toLowerCase())}`)
    return { ...tenant, subscription: null }
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) return null
    throw error
  }
})

function toSession(context: ContextResponse): AuthedSession {
  return { user: context.user, session: context.session }
}

function redirectToTenantSwitch(next: string): never {
  redirect(`/api/auth/force-signout?next=${encodeURIComponent(next)}`)
}

function subscriptionActive(tenant: TenantOrg): boolean {
  const sub = tenant.subscription
  if (!sub) return false
  return isSubscriptionActive({
    status: sub.status,
    trialEnd: sub.trialEnd ? new Date(sub.trialEnd) : null,
  })
}

export function redirectForTenantApiError(error: unknown, next: string): never {
  if (error instanceof ApiClientError) {
    if (error.code === "TENANT_MISMATCH") {
      redirectToTenantSwitch(next)
    }
    if (error.code === "UNAUTHENTICATED") {
      redirect(`/login?next=${encodeURIComponent(next)}`)
    }
    if (error.code === "TENANT_NOT_FOUND") {
      redirect("/")
    }
    if (error.code === "FORBIDDEN" || error.code === "SUBSCRIPTION_INACTIVE") {
      redirect("/forbidden")
    }
  }
  throw error
}

async function loadContext(next: string): Promise<ContextResponse> {
  try {
    return await getContext()
  } catch (error) {
    redirectForTenantApiError(error, next)
  }
}

export async function requireTenantMember(
  next = "/admin",
): Promise<TenantContext> {
  const context = await loadContext(next)
  if (!context.member.isActive) redirect("/pending-approval")

  return {
    session: toSession(context),
    tenant: context.tenant,
    member: {
      id: context.member.id,
      roles: normalizeRoles(context.member.roles),
      role: context.member.role,
    },
  }
}

export async function requireRole(role: RoleName): Promise<TenantContext> {
  const ctx = await requireTenantMember(dashboardPathFor(role))

  if (!hasRole(ctx.member.roles, role)) redirect("/forbidden")
  if (ctx.tenant.status !== "active") redirect("/subscription-inactive")
  if (role !== "Admin" && !subscriptionActive(ctx.tenant)) {
    redirect("/subscription-inactive")
  }
  return ctx
}

export async function requirePanel(
  role: RoleName,
  slug: string,
): Promise<PanelContext> {
  const next = dashboardPathFor(role)
  const context = await loadContext(next)

  if (context.tenant.slug !== slug.toLowerCase()) {
    redirect("/")
  }
  if (!context.member.isActive) redirect("/pending-approval")

  const roles = normalizeRoles(context.member.roles)
  const isAdmin = roles.includes("Admin")
  if (!isAdmin && !roles.includes(role)) {
    const home = homePathFor(roles)
    redirect(home && home !== next ? home : "/forbidden")
  }

  if (
    role !== "Admin" &&
    !isAdmin &&
    !subscriptionActive(context.tenant)
  ) {
    redirect("/subscription-inactive")
  }

  return {
    session: toSession(context),
    tenant: context.tenant,
    member: { id: context.member.id, roles, role: context.member.role },
  }
}
