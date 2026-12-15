/**
 * Request-scoped tenant + membership resolution for Express routes.
 *
 * The tenant comes from the validated request host (or an internal proxy
 * header), never from the session's active organisation alone. A user who
 * belongs to two tenants must never reach tenant A's data through tenant B's
 * URL.
 */
import { auth } from "@/lib/auth"
import { getSubscriptionAccess, isWriteBlocked } from "@/modules/billing/access"
import { pickCurrentSubscription } from "@/lib/plans"
import { prisma } from "@/lib/prisma"
import { normalizeRoles, type RoleName } from "@/lib/rbac"
import { AppError } from "@/lib/platform/errors"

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

export type ApiMember = { id: string; roles: RoleName[] }

export type ApiContext = {
  tenant: ApiTenant
  user: ApiUser | null
  member: ApiMember | null
}

export type AuthRequirement =
  | { kind: "public" }
  | { kind: "guest" }
  | { kind: "session" }
  | { kind: "roles"; roles: readonly RoleName[] }

export type ApiRequest = {
  headers: Headers
  tenantSlug: string | null
  method: string
  path: string
}

const PANEL_ROLES: readonly RoleName[] = ["Manager", "Waiter", "Kitchen"]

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
        select: {
          planKey: true,
          status: true,
          trialEndsAt: true,
          currentPeriodEnd: true,
        },
      },
    },
  })
  if (!org || org.deletedAt) return null
  const current = pickCurrentSubscription(org.subscriptions)
  return {
    id: org.id,
    slug: org.slug,
    name: org.name,
    status: org.status,
    primaryColor: org.primaryColor,
    subscription: current
      ? {
          plan: current.planKey,
          status: current.status,
          trialEnd: current.trialEndsAt,
          periodEnd: current.currentPeriodEnd,
        }
      : null,
  }
}

export async function resolveApiContext(
  request: ApiRequest,
  requirement: AuthRequirement,
): Promise<ApiContext> {
  const slug = request.tenantSlug
  if (!slug) throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")

  const tenant = await loadTenantBySlug(slug)
  if (!tenant || tenant.status !== "active") {
    throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
  }

  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({ headers: request.headers })
  } catch {
    session = null
  }

  if (!session?.user) {
    if (requirement.kind === "roles" || requirement.kind === "session") {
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

  const member = await prisma.member.findUnique({
    where: {
      organizationId_userId: {
        organizationId: tenant.id,
        userId: session.user.id,
      },
    },
    select: { id: true, roles: true, isActive: true },
  })
  if (!member) {
    throw new AppError("FORBIDDEN", "You do not have access to this workspace.")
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

  // Expiry only blocks staff writes. Reads, auth and every billing endpoint
  // stay open so an owner can always renew; guests are never gated here.
  const readOnlyAllowed =
    request.path.startsWith("/api/v1/admin/billing") ||
    request.path.startsWith("/api/v1/invitations") ||
    request.path.startsWith("/api/auth") ||
    request.path.startsWith("/api/v1/auth")
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(
    request.method.toUpperCase(),
  )
  if (mutation && !readOnlyAllowed) {
    const access = await getSubscriptionAccess(tenant.id)
    if (isWriteBlocked(access.access)) {
      throw new AppError(
        access.status === "none" ? "SUBSCRIPTION_INACTIVE" : "SUBSCRIPTION_EXPIRED",
        "This workspace's subscription has expired. Renew it to make changes.",
      )
    }
  }

  return {
    tenant,
    user,
    member: { id: member.id, roles },
  }
}
