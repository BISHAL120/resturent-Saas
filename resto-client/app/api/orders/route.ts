/**
 * @module orders
 * @path /api/orders
 * @method GET
 * @summary List orders with filtering
 *
 * @query {string} [branchId]
 * @query {string} [visitId]
 * @query {string} [customerId]
 * @query {string} [tableId]
 * @query {"draft"|"submitted"|"accepted"|"preparing"|"ready"|"served"|"completed"|"cancelled"|"rejected"} [status]
 * @query {"unpaid"|"pending"|"authorized"|"paid"|"partially_refunded"|"refunded"|"failed"} [paymentStatus]
 *
 * @response 200 { success: true, data: { items: OrderDTO[], nextCursor: string|null } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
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

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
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
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "placedAt", "completedAt", "cancelledAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}