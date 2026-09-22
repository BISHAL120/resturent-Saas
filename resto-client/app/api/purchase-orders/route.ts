/**
 * @module purchase-orders
 * @path /api/purchase-orders
 * @method GET
 * @summary List purchase orders — tenant-scoped
 *
 * @auth Better Auth session required; if `branchId` is supplied it must be
 *       in the active organization. Without `branchId`, returns POs from
 *       every branch in the org.
 *
 * @query {string} [branchId]
 * @query {string} [supplierId]
 * @query {"draft"|"sent"|"partially_received"|"received"|"cancelled"} [status]
 *
 * @response 200 { success: true, data: PurchaseOrderDTO[] }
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
  ForbiddenError,
} from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  supplierId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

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
    if (q.supplierId) where.supplierId = q.supplierId
    if (q.status) where.status = q.status

    const rows = await prisma.purchaseOrder.findMany({
      where,
      include: { _count: { select: { lines: true } } },
      orderBy: { createdAt: "desc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module purchase-orders
 * @path /api/purchase-orders
 * @method POST
 * @summary Create a purchase order with lines — tenant-scoped
 *
 * @auth Better Auth session required; the branchId must belong to the
 *       active organization. Every ingredient in the lines must also live
 *       in a branch of the active org.
 *
 * @body {
 *   branchId, supplierId, currency?, expectedAt?, notes?, lines:
 *     Array<{ ingredientId, quantityOrdered, unit, unitCost }>
 * }
 *
 * @response 201 { success: true, data: PurchaseOrderDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)

    const [supplier, ingredients] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: data.supplierId } }),
      prisma.ingredient.findMany({
        where: {
          id: { in: Array.from(new Set(data.lines.map((l) => l.ingredientId))) },
        },
        select: { id: true, branchId: true },
      }),
    ])
    if (!supplier) throw new NotFoundError("Supplier", data.supplierId)

    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = new Set(tenantBranches.map((b) => b.id))
    for (const ing of ingredients) {
      if (!ing.branchId || !tenantBranchIds.has(ing.branchId)) {
        throw new ForbiddenError(
          "Ingredient not found in this organization",
        )
      }
    }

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
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "expectedAt", "receivedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}