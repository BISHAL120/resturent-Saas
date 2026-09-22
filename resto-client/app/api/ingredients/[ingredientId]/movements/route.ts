/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}/movements
 * @method GET
 * @summary List stock movements (append-only audit) for an ingredient
 *        — tenant-scoped
 *
 * @auth Better Auth session required; the ingredient must belong to a
 *       branch in the active organization.
 *
 * @query {number} [limit=50]
 *
 * @response 200 { success: true, data: { items, balance } }
 *
 *   balance = sum(quantity) across all movements, in base units.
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
  assertBranchChildInTenant,
} from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ ingredientId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { ingredientId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "ingredient",
      id: ingredientId,
    })
    const q = parseQuery(req, paginationSchema)
    const rows = await prisma.stockMovement.findMany({
      where: { ingredientId },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
    })
    const agg = await prisma.stockMovement.aggregate({
      where: { ingredientId },
      _sum: { quantity: true },
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
      balance: agg._sum.quantity ?? 0,
    })
  }),
)

/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}/movements
 * @method POST
 * @summary Record a stock movement (purchase / wastage / adjustment / consumption)
 *        — tenant-scoped
 *
 * @auth Better Auth session required; the ingredient must belong to a
 *       branch in the active organization.
 *
 * @description
 *   Stock movements are append-only — they accumulate as a running balance.
 *   Positive = inflow (purchase, return), negative = outflow (waste, usage).
 *   Quantity is in the ingredient's base unit (look up `baseUnit` first).
 *
 * @body {
 *   type: "opening"|"receive"|"consume"|"waste"|"transfer"|"count_adjust"|"return"|"production"|"reversal",
 *   quantity: number,
 *   unitCost?: number,
 *   reference?: string,
 *   reason?: string,
 *   actorType?: "system"|"staff"|"supplier",
 *   actorId?: string,
 *   occurredAt?: string
 * }
 *
 * @response 201 { success: true, data: StockMovementDTO, balance }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  type: z.enum([
    "opening", "receive", "consume", "waste",
    "transfer", "count_adjust", "return", "production", "reversal",
  ]),
  quantity: z.number(),
  unitCost: z.number().min(0).optional(),
  reference: z.string().max(200).optional(),
  reason: z.string().max(200).optional(),
  actorType: z.enum(["system", "staff", "supplier"]).optional(),
  actorId: z.string().max(80).optional(),
  occurredAt: z.string().datetime().optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { ingredientId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "ingredient",
      id: ingredientId,
    })
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)

    const row = await prisma.stockMovement.create({
      data: {
        ingredientId,
        type: data.type,
        quantity: data.quantity,
        unitCost: data.unitCost ?? 0,
        reference: data.reference,
        reason: data.reason,
        actorType: data.actorType,
        actorId: data.actorId,
        occurredAt: data.occurredAt ? new Date(data.occurredAt) : undefined,
      },
    })
    const agg = await prisma.stockMovement.aggregate({
      where: { ingredientId },
      _sum: { quantity: true },
    })
    return Response.json(
      { success: true, data: serialize(row), balance: agg._sum.quantity ?? 0 },
      { status: 201 },
    )
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}
