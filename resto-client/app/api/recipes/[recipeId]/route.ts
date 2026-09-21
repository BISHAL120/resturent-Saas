/**
 * @module recipes
 * @path /api/recipes/{recipeId}
 * @method GET
 * @summary Get a recipe with ingredient lines
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ recipeId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { recipeId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.recipe.findUnique({
    where: { id: recipeId },
    include: { ingredients: { include: { ingredient: true } } },
  })
  if (!row) throw new NotFoundError("Recipe", recipeId)
  return ok(serialize(row))
})

/**
 * @module recipes
 * @path /api/recipes/{recipeId}
 * @method PATCH
 * @summary Update recipe fields or replace ingredient lines
 *
 * @body {
 *   yieldPortions?, prepLossPct?, status?, effectiveTo?,
 *   ingredients?: Array<{ ingredientId, quantity, unit, prepLossPct? }>
 * }
 *
 * @since 2026-09-21
 */
import type { Prisma } from "@prisma/client"

const patchSchema = z.object({
  yieldPortions: z.number().int().min(1).optional(),
  prepLossPct: z.number().min(0).max(100).optional(),
  status: z.string().optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
  ingredients: z
    .array(
      z.object({
        ingredientId: z.string().min(1),
        quantity: z.number().min(0.0001),
        unit: z.string().min(1).max(20),
        prepLossPct: z.number().min(0).max(100).default(0),
      }),
    )
    .optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { recipeId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)

  const updateData: Prisma.RecipeUpdateInput = {}
  if (data.yieldPortions !== undefined) updateData.yieldPortions = data.yieldPortions
  if (data.prepLossPct !== undefined) updateData.prepLossPct = data.prepLossPct
  if (data.status) updateData.status = data.status
  if (data.effectiveTo !== undefined) {
    updateData.effectiveTo = data.effectiveTo ? new Date(data.effectiveTo) : null
  }

  const result = await prisma.$transaction(async (tx) => {
    if (data.ingredients) {
      await tx.recipeIngredient.deleteMany({ where: { recipeId } })
      await tx.recipeIngredient.createMany({
        data: data.ingredients.map((i) => ({
          recipeId,
          ingredientId: i.ingredientId,
          quantity: i.quantity,
          unit: i.unit,
          prepLossPct: i.prepLossPct,
        })),
      })
    }
    return tx.recipe.update({
      where: { id: recipeId },
      data: updateData,
      include: { ingredients: { include: { ingredient: true } } },
    })
  })
  return ok(serialize(result))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "effectiveFrom", "effectiveTo"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}