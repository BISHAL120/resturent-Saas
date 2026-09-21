/**
 * @module carts
 * @path /api/carts
 * @method GET
 * @summary List carts (optionally filtered by visitor / visit / branch / status)
 *
 * @query {string} [visitorId]
 * @query {string} [visitId]
 * @query {string} [branchId]
 * @query {"open"|"submitted"|"abandoned"|"expired"} [status]
 *
 * @response 200 { success: true, data: CartDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

const querySchema = paginationSchema.extend({
  visitorId: z.string().optional(),
  visitId: z.string().optional(),
  branchId: z.string().optional(),
  status: z.enum(["open", "submitted", "abandoned", "expired"]).optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.visitorId) where.visitorId = q.visitorId
  if (q.visitId) where.visitId = q.visitId
  if (q.branchId) where.branchId = q.branchId
  if (q.status) where.status = q.status
  const rows = await prisma.cart.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { items: true } } },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module carts
 * @path /api/carts
 * @method POST
 * @summary Create a new cart scoped to (visitor, visit?, branch, mode)
 *
 * @body { visitorId, visitId?, branchId, tableSessionId?, customerId?,
 *         orderingMode?: "dine_in"|"pickup"|"delivery", expiresAt? }
 *
 * @response 201 { success: true, data: CartDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError } from "../_shared/errors"

const bodySchema = z.object({
  visitorId: z.string().min(1),
  visitId: z.string().optional(),
  branchId: z.string().min(1),
  tableSessionId: z.string().optional(),
  customerId: z.string().optional(),
  orderingMode: z.enum(["dine_in", "pickup", "delivery"]).default("dine_in"),
  expiresAt: z.string().datetime().optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  // Validate references exist (cheap, fail-fast).
  const [visitor, branch] = await Promise.all([
    prisma.visitor.findUnique({ where: { id: data.visitorId } }),
    prisma.branch.findUnique({ where: { id: data.branchId } }),
  ])
  if (!visitor) throw new NotFoundError("Visitor", data.visitorId)
  if (!branch) throw new NotFoundError("Branch", data.branchId)
  const row = await prisma.cart.create({
    data: {
      visitorId: data.visitorId,
      visitId: data.visitId,
      branchId: data.branchId,
      tableSessionId: data.tableSessionId,
      customerId: data.customerId,
      orderingMode: data.orderingMode,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    },
    include: { items: true },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "expiresAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}