/**
 * @module orders
 * @path /api/orders/{orderId}/items
 * @method GET
 * @summary List the line items on an order (with modifiers)
 *
 * @response 200 { success: true, data: OrderItemDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ orderId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { orderId } = await parseParams(ctx, paramsSchema)
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } })
  if (!order) throw new NotFoundError("Order", orderId)
  const rows = await prisma.orderItem.findMany({
    where: { orderId },
    include: { modifiers: true },
    orderBy: { createdAt: "asc" },
  })
  return ok(rows.map(serialize))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}