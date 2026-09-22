/**
 * @module recipes
 * @path /api/recipes
 * @method GET
 * @summary List recipes — tenant-scoped
 *
 * @description
 *   Recipes join through menuItem → menu → branch. If `menuItemId` is
 *   supplied we assert the item is in the tenant first; otherwise we list
 *   recipes for every menuItem in the tenant's branches.
 *
 * @auth Better Auth session required.
 *
 * @query {string} [menuItemId]
 *
 * @response 200 { success: true, data: RecipeDTO[] }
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
  assertMenuItemInTenant,
} from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  menuItemId: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

    if (q.menuItemId) {
      await assertMenuItemInTenant(ctx.tenant, prisma, q.menuItemId)
      const rows = await prisma.recipe.findMany({
        where: { menuItemId: q.menuItemId },
        include: { ingredients: { include: { ingredient: true } } },
        orderBy: { createdAt: "desc" },
      })
      return ok(rows.map(serialize))
    }

    // No menuItemId: scope to every menuItem in every tenant branch.
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)
    const rows = await prisma.recipe.findMany({
      where: {
        menuItem: {
          menu: { branchId: { in: tenantBranchIds } },
        },
      },
      include: { ingredients: { include: { ingredient: true } } },
      orderBy: { createdAt: "desc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module recipes
 * @path /api/recipes
 * @method POST
 * @summary Create a recipe for a menu item — tenant-scoped
 *
 * @auth Better Auth session required; the menuItem must belong to a
 *       branch in the active organization.
 *
 * @body {
 *   menuItemId, version?, yieldPortions?, prepLossPct?, effectiveFrom?, status?,
 *   ingredients: Array<{ ingredientId, quantity, unit, prepLossPct? }>
 * }
 *
 * @response 201 { success: true, data: RecipeDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { ConflictError, NotFoundError } from "../_shared/errors"
import { assertBranchInTenant } from "../_shared/tenant-assert"

const ingredientSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().min(0.0001),
  unit: z.string().min(1).max(20),
  prepLossPct: z.number().min(0).max(100).default(0),
})

const bodySchema = z.object({
  menuItemId: z.string().min(1),
  version: z.number().int().min(1).default(1),
  yieldPortions: z.number().int().min(1).default(1),
  prepLossPct: z.number().min(0).max(100).default(0),
  effectiveFrom: z.string().datetime().optional(),
  status: z.string().default("active"),
  ingredients: z.array(ingredientSchema).min(1),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertMenuItemInTenant(ctx.tenant, prisma, data.menuItemId)

    // Verify every ingredient in the lines also belongs to this tenant.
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
        // Reuse assertBranchInTenant so the error message is consistent.
        await assertBranchInTenant(ctx.tenant, ing.branchId ?? "", prisma)
      }
    }

    try {
      const row = await prisma.recipe.create({
        data: {
          menuItemId: data.menuItemId,
          version: data.version,
          yieldPortions: data.yieldPortions,
          prepLossPct: data.prepLossPct,
          effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
          status: data.status,
          ingredients: { create: data.ingredients },
        },
        include: { ingredients: { include: { ingredient: true } } },
      })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    } catch {
      throw new ConflictError("Recipe already exists for this menu item")
    }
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
