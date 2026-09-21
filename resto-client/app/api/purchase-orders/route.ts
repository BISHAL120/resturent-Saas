/**
 * @module purchase-orders
 * @path /api/purchase-orders
 * @method GET
 * @summary List purchase orders
 *
 * @query {string} [branchId]
 * @query {string} [supplierId]
 * @query {"draft"|"sent"|"partially_received"|"received"|"cancelled"} [status]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  supplierId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.supplierId) where.supplierId = q.supplierId
  if (q.status) where.status = q.status
  const rows = await prisma.purchaseOrder.findMany({
    where,
    include: { _count: { select: { lines: true } } },
    orderBy: { createdAt: "desc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module purchase-orders
 * @path /api/purchase-orders
 * @method POST
 * @summary Create a purchase order with lines
 *
 * @body {
 *   branchId, supplierId, currency?, expectedAt?, notes?, lines:
 *     Array<{ ingredientId, quantityOrdered, unit, unitCost }>
 * }
 *
 * @response 201 { success: true, data: PurchaseOrderDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError } from "../_shared/errors"

const lineSchema = z.object({
  ingredientId: z.string().min(1),
  quantityOrdered: z.number().min(0.0001),
  unit: z.string().min(1).max(20),
  unitCost: z.number().min(0),
})

const bodySchema = z.object({
  branchId: z.string().min(1),
  supplierId: z.string().min(1),
  currency: z.string().length(3).default("USD"),
  expectedAt: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
  lines: z.array(lineSchema).min(1),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const [branch, supplier] = await Promise.all([
    prisma.branch.findUnique({ where: { id: data.branchId } }),
    prisma.supplier.findUnique({ where: { id: data.supplierId } }),
  ])
  if (!branch) throw new NotFoundError("Branch", data.branchId)
  if (!supplier) throw new NotFoundError("Supplier", data.supplierId)
  const totalAmount = data.lines.reduce(
    (s, l) => s + Math.round(l.quantityOrdered * l.unitCost),
    0,
  )
  const poNumber = `PO-${Date.now().toString(36).toUpperCase()}`
  const row = await prisma.purchaseOrder.create({
    data: {
      branchId: data.branchId,
      supplierId: data.supplierId,
      poNumber,
      currency: data.currency,
      expectedAt: data.expectedAt ? new Date(data.expectedAt) : null,
      notes: data.notes,
      totalAmount,
      status: "draft",
      lines: { create: data.lines },
    },
    include: { lines: { include: { ingredient: true } } },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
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