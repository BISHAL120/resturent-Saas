/**
 * @module finance
 * @path /api/finance/refunds
 * @method GET
 * @summary List refunds
 *
 * @query {string} [branchId]
 * @query {string} [orderId]
 * @query {"pending"|"processed"|"failed"} [status]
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
  orderId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.orderId) where.orderId = q.orderId
  if (q.status) where.status = q.status
  if (q.branchId) where.order = { branchId: q.branchId }
  const rows = await prisma.refund.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { createdAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module finance
 * @path /api/finance/refunds
 * @method POST
 * @summary Issue a refund against a payment
 *
 * @description
 *   Validates the refund amount does not exceed the payment's captured amount
 *   and marks the order's paymentStatus accordingly.
 *
 * @body {
 *   paymentId: string,
 *   orderId: string,
 *   amount: number,
 *   reason: string,
 *   processNow?: boolean
 * }
 *
 * @response 201 { success: true, data: RefundDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../../_shared/errors"

const bodySchema = z.object({
  paymentId: z.string().min(1),
  orderId: z.string().min(1),
  amount: z.number().int().min(1),
  reason: z.string().min(1).max(500),
  processNow: z.boolean().default(true),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const payment = await prisma.payment.findUnique({ where: { id: data.paymentId } })
  if (!payment) throw new NotFoundError("Payment", data.paymentId)
  if (payment.orderId !== data.orderId) {
    throw new ConflictError("paymentId does not belong to that order")
  }
  if (payment.status !== "captured") {
    throw new ConflictError("Can only refund captured payments")
  }

  // Sum existing processed refunds
  const agg = await prisma.refund.aggregate({
    where: { paymentId: payment.id, status: "processed" },
    _sum: { amount: true },
  })
  const alreadyRefunded = agg._sum.amount ?? 0
  if (alreadyRefunded + data.amount > payment.amount) {
    throw new ConflictError("Refund exceeds captured amount")
  }

  const refund = await prisma.$transaction(async (tx) => {
    const r = await tx.refund.create({
      data: {
        paymentId: payment.id,
        orderId: data.orderId,
        amount: data.amount,
        reason: data.reason,
        status: data.processNow ? "processed" : "pending",
        processedAt: data.processNow ? new Date() : null,
      },
    })
    if (data.processNow) {
      const order = await tx.order.findUnique({ where: { id: data.orderId } })
      if (order) {
        const total = order.total
        const newAgg = await tx.refund.aggregate({
          where: { orderId: data.orderId, status: "processed" },
          _sum: { amount: true },
        })
        const refunded = newAgg._sum.amount ?? 0
        const newStatus =
          refunded >= total ? "refunded" : refunded > 0 ? "partially_refunded" : order.paymentStatus
        await tx.order.update({
          where: { id: data.orderId },
          data: { paymentStatus: newStatus },
        })
      }
    }
    return r
  })

  return Response.json({ success: true, data: serialize(refund) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "processedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}