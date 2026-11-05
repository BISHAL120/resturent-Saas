/**
 * Request-scoped tenant + membership resolution for API routes.
 *
 * The tenant is resolved from the request host (or the proxy's header), never
 * from the session's "active organisation" alone: a user who belongs to two
 * tenants must never reach tenant A's data through tenant B's URL.
 */
import { auth } from "@/lib/auth"
import { isSubscriptionActive, pickCurrentSubscription } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { normalizeRoles, type RoleName } from "@/lib/rbac"
import { TENANT_HEADER, tenantSlugFromHost } from "@/lib/tenant/domain"

import { AppError } from "./errors"

export type ApiTenant = {
  id: string
  slug: string
  name: string
  status: string
  primaryColor: string | null
  subscription: {
    plan: string
    status: string
    trialEnd: Date | null
    periodEnd: Date | null
  } | null
}

export type ApiUser = { id: string; email: string; name: string }

export type ApiMember = { id: string; role: string; roles: RoleName[] }

export type ApiContext = {
  tenant: ApiTenant
  user: ApiUser | null
  member: ApiMember | null
}

export type AuthRequirement =
  | { kind: "public" }
  | { kind: "guest" }
  | { kind: "roles"; roles: readonly RoleName[] }

/** Panels an Admin may enter as a superuser. */
const PANEL_ROLES: readonly RoleName[] = ["Manager", "Waiter", "Kitchen"]

/** True when the member's roles satisfy the route requirement. */
export function canAccess(
  required: readonly RoleName[],
  roles: readonly RoleName[],
): boolean {
  if (required.some((role) => roles.includes(role))) return true
  return (
    roles.includes("Admin") &&
    required.every((role) => PANEL_ROLES.includes(role))
  )
}

/** Lower-cased tenant slug for a request, or null on the apex host. */
export function tenantSlugForRequest(headers: Headers): string | null {
  const header = headers.get(TENANT_HEADER)?.trim()
  if (header) return header.toLowerCase()
  return tenantSlugFromHost(headers.get("host"))
}

/** Organisation + current subscription for a slug. */
export async function loadTenantBySlug(
  slug: string,
): Promise<ApiTenant | null> {
  const org = await prisma.organization.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      primaryColor: true,
      deletedAt: true,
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
    slug: org.slug,
    name: org.name,
    status: org.status,
    primaryColor: org.primaryColor,
    subscription: pickCurrentSubscription(org.subscriptions),
  }
}

/**
 * Resolve the caller for one request. Throws AppError:
 * - TENANT_NOT_FOUND when the host has no active tenant
 * - UNAUTHENTICATED when the route requires a session
 * - FORBIDDEN when the caller is not an active member or lacks the role
 * - SUBSCRIPTION_INACTIVE when a non-admin's trial/subscription lapsed
 */
export async function resolveApiContext(
  request: Request,
  requirement: AuthRequirement,
): Promise<ApiContext> {
  const slug = tenantSlugForRequest(request.headers)
  if (!slug) throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")

  const tenant = await loadTenantBySlug(slug)
  if (!tenant || tenant.status !== "active") {
    throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
  }

  const session = await auth.api.getSession({ headers: request.headers })

  if (!session?.user) {
    if (requirement.kind === "roles") {
      throw new AppError("UNAUTHENTICATED", "Authentication required.")
    }
    return { tenant, user: null, member: null }
  }

  const user: ApiUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  }

  if (requirement.kind !== "roles") {
    return { tenant, user, member: null }
  }

  // Membership is checked first: a session that has not joined this tenant
  // gets a plain 403 and can still authenticate to accept an invitation.
  const member = await prisma.member.findUnique({
    where: {
      organizationId_userId: {
        organizationId: tenant.id,
        userId: session.user.id,
      },
    },
    select: { id: true, role: true, roles: true, isActive: true },
  })
  if (!member) {
    throw new AppError("FORBIDDEN", "You do not have access to this workspace.")
  }

  // A session is bound to exactly one tenant at sign-in. Host-scoped cookies
  // already isolate browsers, but this also rejects a session that was
  // replayed or bound to another workspace before it can read panel data.
  const sessionTenantId = session.session.activeOrganizationId
  if (!sessionTenantId || sessionTenantId !== tenant.id) {
    throw new AppError(
      "TENANT_MISMATCH",
      "This session belongs to a different workspace. Sign in again for this workspace.",
    )
  }

  if (!member.isActive) {
    throw new AppError(
      "FORBIDDEN",
      "Your account is awaiting administrator approval.",
    )
  }

  const roles = normalizeRoles(member.roles)
  if (!canAccess(requirement.roles, roles)) {
    throw new AppError("FORBIDDEN", "Your role cannot perform this action.")
  }

  if (!roles.includes("Admin") && !isSubscriptionActive(tenant.subscription)) {
    throw new AppError(
      "SUBSCRIPTION_INACTIVE",
      "This workspace's subscription is inactive.",
    )
  }

  return {
    tenant,
    user,
    member: { id: member.id, role: member.role, roles },
  }
}