import type { Request, Response } from "express"

import { requestIdOf, resolveTenantSlug } from "@/core/http/request-context"
import { sendError } from "@/core/http/define-route"
import { AppError } from "@/lib/platform/errors"
import { prisma } from "@/lib/prisma"

export async function publicTenantController(req: Request, res: Response): Promise<void> {
  const requestId = requestIdOf(req)
  try {
    const slug = String(req.params.slug ?? "").trim().toLowerCase()
    const hostSlug = resolveTenantSlug(req)
    if (!slug || !hostSlug || slug !== hostSlug) {
      throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
    }

    const tenant = await prisma.organization.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        logoUrl: true,
        primaryColor: true,
        deletedAt: true,
      },
    })
    if (!tenant || tenant.deletedAt || tenant.status !== "active") {
      throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
    }

    res.status(200).set("cache-control", "no-store").json({
      success: true,
      data: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        logoUrl: tenant.logoUrl,
        primaryColor: tenant.primaryColor,
      },
    })
  } catch (error) {
    sendError(res, error, requestId)
  }
}
