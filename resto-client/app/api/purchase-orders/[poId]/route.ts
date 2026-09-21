/**
 * @module purchase-orders
 * @path /api/purchase-orders/{poId}
 * @method GET
 * @summary Get a purchase order with lines + receipts
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ poId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { poId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.purchaseOrder.findUnique({
    where: { id: poId },
    include: {
      lines: { include: { ingredient: true } },
      receipts: true,
    },
  })
  if (!row) throw new NotFoundError("PurchaseOrder", poId)
  return ok(serialize(row))
})

/**
 * @module purchase-orders
 * @path /api/purchase-orders/{poId}
 * @method PATCH
 * @summary Update a purchase order (status / expectedAt / notes)
 *
 * @body {
 *   status?: "draft"|"sent"|"partially_received"|"received"|"cancelled",
 *   expectedAt?: string, receivedAt?: string, notes?: string
 * }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  status: z.enum(["draft", "sent", "partially_received", "received", "cancelled"]).optional(),
  expectedAt: z.string().datetime().nullable().optional(),
  receivedAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { poId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData: Record<string, unknown> = { ...data }
  if (data.expectedAt !== undefined) updateData.expectedAt = data.expectedAt ? new Date(data.expectedAt) : null
  if (data.receivedAt !== undefined) updateData.receivedAt = data.receivedAt ? new Date(data.receivedAt) : null
  const row = await prisma.purchaseOrder.update({ where: { id: poId }, data: updateData })
  return ok(serialize(row))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "expectedAt", "receivedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}