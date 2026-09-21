/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}
 * @method GET
 * @summary Get an ingredient (with stock movement summary)
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ ingredientId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { ingredientId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.ingredient.findUnique({
    where: { id: ingredientId },
    include: { _count: { select: { stockMovements: true } } },
  })
  if (!row) throw new NotFoundError("Ingredient", ingredientId)
  return ok(serialize(row))
})

/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}
 * @method PATCH
 * @summary Update ingredient fields
 *
 * @body { name?, category?, reorderLevel?, reorderQty?, lastCostPerBase?, storageLocation?, shelfLifeDays?, status? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  category: z.string().max(60).nullable().optional(),
  reorderLevel: z.number().min(0).optional(),
  reorderQty: z.number().min(0).optional(),
  lastCostPerBase: z.number().min(0).optional(),
  storageLocation: z.string().max(120).nullable().optional(),
  shelfLifeDays: z.number().int().min(0).nullable().optional(),
  status: z.string().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { ingredientId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const row = await prisma.ingredient.update({ where: { id: ingredientId }, data })
  return ok(serialize(row))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}