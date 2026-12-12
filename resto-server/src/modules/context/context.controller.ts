import type { Request, Response } from "express"
import { fromNodeHeaders } from "better-auth/node"

import { logger } from "@/core/logging/logger"
import { requestIdOf, resolveHost, resolveTenantSlug } from "@/core/http/request-context"
import { auth } from "@/lib/auth"
import { loadTenantBySlug } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { sendError } from "@/core/http/define-route"
import { normalizeRoles } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"

export async function contextController(req: Request, res: Response): Promise<void> {
  const requestId = requestIdOf(req)
  try {
    const headers = fromNodeHeaders(req.headers)
    const tenantSlug = resolveTenantSlug(req)
    if (!tenantSlug) throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")

    const tenant = await loadTenantBySlug(tenantSlug)
    if (!tenant || tenant.status !== "active") {
      throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
    }

    let session: Awaited<ReturnType<typeof auth.api.getSession>> = null
    try {
      session = await auth.api.getSession({ headers })
    } catch {
      session = null
    }
    if (!session?.user) throw new AppError("UNAUTHENTICATED", "Authentication required.")

    const member = await prisma.member.findUnique({
      where: {
        organizationId_userId: {
          organizationId: tenant.id,
          userId: session.user.id,
        },
      },
      select: { id: true, roles: true, isActive: true },
    })
    if (!member) throw new AppError("FORBIDDEN", "You do not have access to this workspace.")
    if (!member.isActive) {
      throw new AppError(
        "FORBIDDEN",
        "Your account is awaiting administrator approval.",
      )
    }

    const roles = normalizeRoles(member.roles)

    res.status(200).set("cache-control", "no-store").json({
      success: true,
      data: {
        user: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image ?? null,
        },
        session: {
          id: session.session.id,
          // Derived from the validated host; no longer stored on the session.
          activeOrganizationId: tenant.id,
          expiresAt: session.session.expiresAt,
        },
        tenant,
        member: {
          id: member.id,
          // Deprecated compatibility field: roles are authoritative.
          role: roles.includes("Admin") ? "admin" : "member",
          roles,
          isActive: member.isActive,
        },
      },
    })
  } catch (error) {
    logger.warn({ requestId, host: resolveHost(req) }, "context failed")
    sendError(res, error, requestId)
  }
}
