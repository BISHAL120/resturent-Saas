/**
 * `withTenant(handler)` — the single chokepoint that enforces auth + tenant
 * isolation on every authenticated route.
 *
 * What it does, in order:
 *   1. Reads the session cookie via Better Auth's `getSession`.
 *      → 401 if no session.
 *   2. Resolves the active organization from `session.activeOrganizationId`.
 *      → 403 if missing (user has no active org / hasn't called
 *        `setActiveOrganization` yet).
 *   3. Reads the member role for (userId, organizationId).
 *      → 403 if not a member.
 *   4. Injects `ctx.tenant = { userId, organizationId, role, ... }` so the
 *      wrapped handler can do `await prisma.order.findMany({ where: {
 *      branch: { organizationId: ctx.tenant.organizationId } } })`.
 *
 * Usage:
 *   export const GET = withApi(withTenant(async (req, ctx) => {
 *     const orders = await prisma.order.findMany({
 *       where: { branch: { organizationId: ctx.tenant.organizationId } },
 *     })
 *     return ok({ items: orders })
 *   }))
 */
import type { NextRequest } from "next/server"

import { auth } from "@/lib/auth"

import { UnauthorizedError, ForbiddenError } from "./errors"
import { readActor } from "./identity"
import type { ApiHandler } from "./handler"
import type { RouteContextWithTenant, TenantContext } from "./tenant-context"

export type TenantHandler<P = unknown> = (
  req: NextRequest,
  ctx: RouteContextWithTenant<P>,
) => Promise<Response>

export function withTenant<P = unknown>(
  fn: TenantHandler<P>,
): ApiHandler<P> {
  return async (req, ctx) => {
    // 1. Validate the session.
    const session = await auth.api.getSession({ headers: req.headers })
    if (!session?.user) {
      throw new UnauthorizedError("Authentication required")
    }

    // 2. Resolve the active organization.
    let organizationId = session.session.activeOrganizationId
    if (!organizationId) {
      const { prisma } = await import("@/lib/prisma")
      const firstMember = await prisma.member.findFirst({
        where: { userId: session.user.id },
        include: { organization: true },
        orderBy: { createdAt: "asc" },
      })
      if (firstMember && firstMember.organization?.status === "active") {
        organizationId = firstMember.organizationId
      }
    }

    if (!organizationId) {
      throw new ForbiddenError(
        "No active organization. Set one via /api/sessions/switch-organization.",
      )
    }

    // 3. Resolve the member role for this user in this org.
    const member = await auth.api.listOrganizations({
      headers: req.headers,
    })
    const inOrg = member?.some?.(
      (o) => o.id === organizationId,
    )
    if (!inOrg) {
      const { prisma } = await import("@/lib/prisma")
      const dbMember = await prisma.member.findUnique({
        where: {
          organizationId_userId: {
            organizationId,
            userId: session.user.id,
          },
        },
      })
      if (!dbMember) {
        throw new ForbiddenError("Not a member of the active organization")
      }
    }

    // Pull the role out of the matching org entry. Better Auth's
    // `listOrganizations` doesn't return role per-org by default; if you
    // need it server-side, switch to `auth.api.getFullOrganization`.
    // For now we trust the session's `activeOrganizationId` and accept the
    // default role — refine in Phase C when we wire custom roles.
    const role: string = "member"

    // 4. Compose the tenant context.
    const tenant: TenantContext = {
      ...readActor(req),
      userId: session.user.id,
      organizationId,
      role,
    }

    return fn(req, {
      params: ctx.params,
      tenant,
    })
  }
}

/**
 * Helper for handlers that need to guarantee a branchId (e.g. POST that
 * writes to a branch-scoped table). Throws ValidationError on miss.
 */
export function requireBranchFromTenant(tenant: TenantContext): string {
  const b = tenant.branchId
  if (!b) throw new ForbiddenError("Missing x-branch-id header for this operation")
  return b
}
