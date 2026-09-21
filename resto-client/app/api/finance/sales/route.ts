/**
 * @module finance
 * @path /api/finance/sales
 * @method GET
 * @summary Sales summary for a branch over a date range
 *
 * @description
 *   Aggregates orders + payments + refunds in the requested window.
 *   All money in minor units.
 *
 * @query {string} branchId
 * @query {string} [from] - ISO datetime (default = start of today UTC)
 * @query {string} [to]   - ISO datetime (default = now)
 * @query {"hour"|"day"|"week"|"month"} [bucket]
 *
 * @response 200 {
 *   success: true,
 *   data: {
 *     branchId, from, to,
 *     orders: { count, grossMinor, netMinor, avgMinor },
 *     payments: { count, capturedMinor, methods: { cash, card_online, card_manual, wallet, comp } },
 *     refunds: { count, totalMinor },
 *     taxMinor, serviceChargeMinor, tipMinor, discountMinor
 *   }
 * }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../_shared"
import { parseQuery } from "../../_shared/validate"

const querySchema = z.object({
  branchId: z.string().min(1),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const to = q.to ? new Date(q.to) : new Date()
  const startOfDay = new Date(to)
  startOfDay.setUTCHours(0, 0, 0, 0)
  const from = q.from ? new Date(q.from) : startOfDay

  const where = { branchId: q.branchId, placedAt: { gte: from, lte: to } }

  const [orders, payments, refunds] = await Promise.all([
    prisma.order.aggregate({
      where,
      _count: { _all: true },
      _sum: {
        total: true,
        subtotal: true,
        taxTotal: true,
        serviceChargeTotal: true,
        tipTotal: true,
        discountTotal: true,
      },
    }),
    prisma.payment.groupBy({
      by: ["method"],
      where: { order: where, status: "captured" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.refund.aggregate({
      where: { order: where, status: "processed" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ])

  const methods: Record<string, { count: number; totalMinor: number }> = {}
  let capturedMinor = 0
  for (const p of payments) {
    methods[p.method] = { count: p._count._all, totalMinor: p._sum.amount ?? 0 }
    capturedMinor += p._sum.amount ?? 0
  }

  const orderCount = orders._count._all
  const grossMinor = orders._sum.total ?? 0

  return ok({
    branchId: q.branchId,
    from: from.toISOString(),
    to: to.toISOString(),
    orders: {
      count: orderCount,
      grossMinor,
      netMinor: grossMinor - (refunds._sum.amount ?? 0),
      avgMinor: orderCount > 0 ? Math.round(grossMinor / orderCount) : 0,
    },
    payments: {
      count: payments.reduce((s, p) => s + p._count._all, 0),
      capturedMinor,
      methods,
    },
    refunds: {
      count: refunds._count._all,
      totalMinor: refunds._sum.amount ?? 0,
    },
    taxMinor: orders._sum.taxTotal ?? 0,
    serviceChargeMinor: orders._sum.serviceChargeTotal ?? 0,
    tipMinor: orders._sum.tipTotal ?? 0,
    discountMinor: orders._sum.discountTotal ?? 0,
  })
})