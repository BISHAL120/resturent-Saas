/**
 * @module recipes
 * @path /api/recipes/{recipeId}
 * @method GET
 * @summary Get a recipe with ingredient lines — tenant-scoped
 *
 * @auth Better Auth session required; the recipe's menuItem must belong to
 *       a branch in the active organization.
 *
 * @response 200 { success: true, data: RecipeDTO }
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

const paramsSchema = z.object({ recipeId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { recipeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "recipe",
      id: recipeId,
    })
    const row = await prisma.recipe.findUnique({
      where: { id: recipeId },
      include: { ingredients: { include: { ingredient: true } } },
    })
    if (!row) {
      throw new Error("Recipe not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module recipes
 * @path /api/recipes/{recipeId}
 * @method PATCH
 * @summary Update recipe fields or replace ingredient lines — tenant-scoped
 *
 * @auth Better Auth session required; the recipe's menuItem must belong to
 *       a branch in the active organization.
 *
 * @body {
 *   yieldPortions?, prepLossPct?, status?, effectiveTo?,
 *   ingredients?: Array<{ ingredientId, quantity, unit, prepLossPct? }>
 * }
 *
 * @response 200 { success: true, data: RecipeDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import type { Prisma } from "@prisma/client"

import { NotFoundError } from "../../_shared/errors"
import { assertBranchInTenant } from "../../_shared/tenant-assert"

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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { recipeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "recipe",
      id: recipeId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)

    // If ingredient lines are being replaced, verify every ingredient
    // belongs to a branch in this tenant.
    if (data.ingredients) {
      const ingredientIds = Array.from(
        new Set(data.ingredients.map((i) => i.ingredientId)),
      )
      const ingredients = await prisma.ingredient.findMany({
        where: { id: { in: ingredientIds } },
        select: { id: true, branchId: true },
      })
      if (ingredients.length !== ingredientIds.length) {
        throw new NotFoundError("One or more ingredients")
      }
      const tenantBranches = await prisma.branch.findMany({
        where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
        select: { id: true },
      })
      const tenantBranchIds = new Set(tenantBranches.map((b) => b.id))
      for (const ing of ingredients) {
        if (!ing.branchId || !tenantBranchIds.has(ing.branchId)) {
          await assertBranchInTenant(ctx.tenant, ing.branchId ?? "", prisma)
        }
      }
    }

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
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "effectiveFrom", "effectiveTo"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
