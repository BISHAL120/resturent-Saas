/**
 * @module branches
 * @path /api/branches
 * @method GET
 * @summary List branches in the active organization
 *
 * The `organizationId` query param is IGNORED — branches are always
 * scoped to the caller's active organization via `withTenant`.
 *
 * @query {"open"|"closed"|"renovating"} [openStatus]
 *
 * @auth Better Auth session required.
 *
 * @response 200 { success: true, data: BranchDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  // Kept for backwards-compat but the value is ignored. The active org
  // from `ctx.tenant.organizationId` is the only source of truth.
  organizationId: z.string().optional(),
  openStatus: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)
    const where: Record<string, unknown> = {
      deletedAt: null,
      organizationId: ctx.tenant.organizationId,
    }
    if (q.openStatus) where.openStatus = q.openStatus
    const rows = await prisma.branch.findMany({
      where,
      include: { organization: { select: { id: true, name: true, slug: true } } },
      orderBy: { name: "asc" },
    })
    return ok(rows.map(serialize))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
