/**
 * @module finance
 * @path /api/finance/expenses
 * @method GET
 * @summary List expenses with filters
 *
 * @query {string} [branchId]
 * @query {"pending"|"approved"|"rejected"} [status]
 * @query {string} [category]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../_shared"
import { parseQuery } from "../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../_shared/pagination"

const querySchema = paginationSchema.extend({
  branchId: z.string().optional(),
  status: z.string().optional(),
  category: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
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
})

/**
 * @module finance
 * @path /api/finance/expenses
 * @method POST
 * @summary Record an expense
 *
 * @body { branchId, category, vendor?, description, amount, currency?, occurredAt?, attachmentUrl? }
 *
 * @since 2026-09-21
 */
import { NotFoundError } from "../../_shared/errors"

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

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } })
  if (!branch) throw new NotFoundError("Branch", data.branchId)
  const row = await prisma.expense.create({
    data: {
      ...data,
      occurredAt: data.occurredAt ? new Date(data.occurredAt) : new Date(),
      status: "pending",
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["occurredAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}