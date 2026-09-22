/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method GET
 * @summary Get an organization by ID — tenant-scoped
 *
 * @auth Better Auth session required; the caller must be a member of the
 *       organization identified by `organizationId`.
 *
 * @response 200 { success: true, data: OrganizationDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertOrgScope,
  NotFoundError,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({
  organizationId: z.string().min(1),
})

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { organizationId } = await parseParams(ctx, paramsSchema)
    assertOrgScope(ctx.tenant, organizationId)
    const row = await prisma.organization.findUnique({ where: { id: organizationId } })
    if (!row) throw new NotFoundError("Organization", organizationId)
    return ok({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
  }),
)

/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method PATCH
 * @summary Update an organization — tenant-scoped, owner/admin only
 *
 * @auth Better Auth session required; caller must be a member of the
 *       organization AND have role in [owner, admin].
 *
 * @body { name?, slug?, legalName?, logoUrl?, primaryColor?, timezone?, defaultCurrency?, status? }
 *
 * @response 200 { success: true, data: OrganizationDTO }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { requireRole } from "../../_shared/handler"

const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  slug: z.string().min(1).max(80).optional(),
  legalName: z.string().max(300).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  primaryColor: z.string().max(20).nullable().optional(),
  timezone: z.string().max(80).optional(),
  defaultCurrency: z.string().length(3).optional(),
  status: z.enum(["active", "suspended"]).optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { organizationId } = await parseParams(ctx, paramsSchema)
    assertOrgScope(ctx.tenant, organizationId)
    requireRole(ctx.tenant, "owner", "admin")
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const row = await prisma.organization.update({
      where: { id: organizationId },
      data,
    })
    return ok({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
  }),
)

/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method DELETE
 * @summary Soft-delete an organization — tenant-scoped, owner only
 *
 * @auth Better Auth session required; caller must be the owner of the
 *       organization. Admins are deliberately NOT permitted on delete —
 *       ownership transfer is a separate workflow.
 *
 * @response 204 (no content)
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { organizationId } = await parseParams(ctx, paramsSchema)
    assertOrgScope(ctx.tenant, organizationId)
    requireRole(ctx.tenant, "owner")
    await prisma.organization.update({
      where: { id: organizationId },
      data: { deletedAt: new Date(), status: "suspended" },
    })
    return new Response(null, { status: 204 })
  }),
)
