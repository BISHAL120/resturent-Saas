/**
 * @module finance
 * @path /api/finance/cash-drawers
 * @method GET
 * @summary List cash drawers — tenant-scoped
 *
 * @auth Better Auth session required; if branchId is supplied it must be
 *       in the active organization. Without branchId, returns drawers from
 *       every branch in the org.
 *
 * @query {string} [branchId]
 * @query {"open"|"closed"|"reconciled"} [status]
 *
 * @response 200 { success: true, data: CashDrawerDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertBranchInTenant,
} from "../../_shared"
import { parseQuery } from "../../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)

    const where: Record<string, unknown> = {
      branchId: q.branchId && tenantBranchIds.includes(q.branchId)
        ? q.branchId
        : { in: tenantBranchIds },
    }
    if (q.status) where.status = q.status

    const rows = await prisma.cashDrawer.findMany({
      where,
      orderBy: { openedAt: "desc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module finance
 * @path /api/finance/cash-drawers
 * @method POST
 * @summary Open a new cash drawer for a branch/staff — tenant-scoped
 *
 * @auth Better Auth session required; the branchId must belong to the
 *       active organization.
 *
 * @body { branchId, staffId?, openingFloat: number }
 *
 * @response 201 { success: true, data: CashDrawerDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { ConflictError } from "../../_shared/errors"

const bodySchema = z.object({
  branchId: z.string().min(1),
  staffId: z.string().optional(),
  openingFloat: z.number().int().min(0),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)

    // Only one open drawer per branch at a time
    const existing = await prisma.cashDrawer.findFirst({
      where: { branchId: data.branchId, status: "open" },
    })
    if (existing) throw new ConflictError("Branch already has an open cash drawer")

    const row = await prisma.cashDrawer.create({
      data: {
        branchId: data.branchId,
        staffId: data.staffId,
        openingFloat: data.openingFloat,
        status: "open",
      },
    })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["openedAt", "closedAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
