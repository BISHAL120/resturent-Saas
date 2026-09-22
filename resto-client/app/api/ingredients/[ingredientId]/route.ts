/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}
 * @method GET
 * @summary Get an ingredient (with stock movement summary) — tenant-scoped
 *
 * @auth Better Auth session required; the ingredient must belong to a
 *       branch in the active organization.
 *
 * @response 200 { success: true, data: IngredientDTO }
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
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ ingredientId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { ingredientId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "ingredient",
      id: ingredientId,
    })
    const row = await prisma.ingredient.findUnique({
      where: { id: ingredientId },
      include: { _count: { select: { stockMovements: true } } },
    })
    if (!row) {
      // Race: deleted between assertion and read — treat as cross-tenant deny.
      throw new Error("Ingredient not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module ingredients
 * @path /api/ingredients/{ingredientId}
 * @method PATCH
 * @summary Update ingredient fields — tenant-scoped
 *
 * @auth Better Auth session required; the ingredient must belong to a
 *       branch in the active organization.
 *
 * @body { name?, category?, reorderLevel?, reorderQty?, lastCostPerBase?, storageLocation?, shelfLifeDays?, status? }
 *
 * @response 200 { success: true, data: IngredientDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { ingredientId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "ingredient",
      id: ingredientId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const row = await prisma.ingredient.update({ where: { id: ingredientId }, data })
    return ok(serialize(row))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}
