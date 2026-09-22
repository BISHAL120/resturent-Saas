/**
 * @module orders
 * @path /api/orders
 * @method GET
 * @summary List orders with filtering — tenant-scoped
 *
 * All `branchId` filters are forced to a branch in the active org via
 * `ctx.tenant.organizationId`. Any `branchId` passed in the query that
 * doesn't belong to the active tenant is ignored.
 *
 * @query {string} [branchId]
 * @query {string} [visitId]
 * @query {string} [customerId]
 * @query {string} [tableId]
 * @query {"draft"|"submitted"|"accepted"|"preparing"|"ready"|"served"|"completed"|"cancelled"|"rejected"} [status]
 * @query {"unpaid"|"pending"|"authorized"|"paid"|"partially_refunded"|"refunded"|"failed"} [paymentStatus]
 *
 * @auth Better Auth session required.
 *
 * @response 200 { success: true, data: { items: OrderDTO[], nextCursor: string|null } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"
import { parseQuery } from "../_shared/validate"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

const querySchema = paginationSchema.extend({
  branchId: z.string().optional(),
  visitId: z.string().optional(),
  customerId: z.string().optional(),
  tableId: z.string().optional(),
  status: z.string().optional(),
  paymentStatus: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

    // Tenant-scoped where: every branchId we accept must be in the
    // active organization. We resolve the set of branch ids up front
    // and intersect.
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)

    const where: Record<string, unknown> = {
      branchId: { in: tenantBranchIds },
    }
    if (q.branchId && tenantBranchIds.includes(q.branchId)) {
      // Caller asked for a specific branch — narrow to it.
      where.branchId = q.branchId
    }
    if (q.visitId) where.visitId = q.visitId
    if (q.customerId) where.customerId = q.customerId
    if (q.tableId) where.tableId = q.tableId
    if (q.status) where.status = q.status
    if (q.paymentStatus) where.paymentStatus = q.paymentStatus

    const rows = await prisma.order.findMany({
      where,
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: { placedAt: "desc" },
      include: {
        _count: { select: { items: true } },
        branch: { select: { id: true, name: true, currency: true } },
      },
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "placedAt", "completedAt", "cancelledAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
