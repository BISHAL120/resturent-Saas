/**
 * @module finance
 * @path /api/finance/expenses
 * @method GET
 * @summary List expenses with filters — tenant-scoped
 *
 * @auth Better Auth session required; branchId must be in the active
 *       organization.
 *
 * @query {string} [branchId]
 * @query {"pending"|"approved"|"rejected"} [status]
 * @query {string} [category]
 *
 * @response 200 { success: true, data: { items: ExpenseDTO[], nextCursor: string|null } }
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
import { paginationSchema, buildNextCursor } from "../../_shared/pagination"

const querySchema = paginationSchema.extend({
  branchId: z.string().optional(),
  status: z.string().optional(),
  category: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

    // Resolve tenant branch ids.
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
    if (q.category) where.category = q.category

    const rows = await prisma.expense.findMany({
      where,
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: { occurredAt: "desc" },
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

/**
 * @module finance
 * @path /api/finance/expenses
 * @method POST
 * @summary Record an expense — tenant-scoped
 *
 * @auth Better Auth session required; the branchId must belong to the
 *       active organization.
 *
 * @body { branchId, category, vendor?, description, amount, currency?, occurredAt?, attachmentUrl? }
 *
 * @response 201 { success: true, data: ExpenseDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  branchId: z.string().min(1),
  category: z.string().min(1).max(60),
  vendor: z.string().max(120).optional(),
  description: z.string().min(1).max(500),
  amount: z.number().int().min(0),
  currency: z.string().length(3).default("USD"),
  occurredAt: z.string().datetime().optional(),
  attachmentUrl: z.string().url().optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)
    const row = await prisma.expense.create({
      data: {
        ...data,
        occurredAt: data.occurredAt ? new Date(data.occurredAt) : new Date(),
        status: "pending",
      },
    })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["occurredAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}
