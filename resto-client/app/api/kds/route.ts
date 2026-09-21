/**
 * @module kds
 * @path /api/kds
 * @method GET
 * @summary Query the kitchen display: orders grouped for kitchen stations
 *
 * @description
 *   Returns a flat list of items being prepared/served, filtered by branch,
 *   station, and order status. Suitable for a KDS UI to refresh on a poll.
 *   Items are de-normalized with order + table references for kitchen display.
 *
 * @query {string} [branchId] - required for production
 * @query {"kitchen"|"bar"|"grill"|"dessert"|"cold"} [station]
 * @query {"submitted"|"accepted"|"preparing"} [status]
 *   default includes submitted, accepted, preparing
 * @query {number} [limit=50]
 *
 * @response 200 {
 *   success: true,
 *   data: {
 *     orders: Array<{
 *       orderId, publicReference, status, tableLabel,
 *       placedAt,
 *       items: Array<{
 *         id, name, quantity, modifiers[], notes, station, status
 *       }>
 *     }>,
 *     fetchedAt
 *   }
 * }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  station: z.enum(["kitchen", "bar", "grill", "dessert", "cold"]).optional(),
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

const KITCHEN_STATUSES = ["submitted", "accepted", "preparing"]

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const statuses = q.status ? [q.status] : KITCHEN_STATUSES

  const where: Record<string, unknown> = {
    status: { in: statuses },
    items: {
      some: q.station ? { station: q.station } : {},
    },
  }
  if (q.branchId) where.branchId = q.branchId

  const orders = await prisma.order.findMany({
    where,
    take: q.limit,
    orderBy: { placedAt: "asc" },
    include: {
      items: {
        where: q.station ? { station: q.station } : {},
        include: { modifiers: true },
        orderBy: { createdAt: "asc" },
      },
    },
  })

  return ok({
    orders: orders.map((o) => ({
      orderId: o.id,
      publicReference: o.publicReference,
      status: o.status,
      tableLabel: o.tableLabel ?? null,
      placedAt: o.placedAt.toISOString(),
      items: o.items.map((it) => ({
        id: it.id,
        name: it.name,
        quantity: it.quantity,
        notes: it.notes ?? null,
        station: it.station ?? "kitchen",
        status: it.status,
        modifiers: it.modifiers.map((m) => ({
          name: m.name,
          priceDelta: m.priceDelta,
        })),
      })),
    })),
    fetchedAt: new Date().toISOString(),
  })
})