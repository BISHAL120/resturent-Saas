/**
 * @module recipes
 * @path /api/recipes
 * @method GET
 * @summary List recipes
 *
 * @query {string} [menuItemId]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  menuItemId: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.menuItemId) where.menuItemId = q.menuItemId
  const rows = await prisma.recipe.findMany({
    where,
    include: { ingredients: { include: { ingredient: true } } },
    orderBy: { createdAt: "desc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module recipes
 * @path /api/recipes
 * @method POST
 * @summary Create a recipe for a menu item
 *
 * @body {
 *   menuItemId, version?, yieldPortions?, prepLossPct?, effectiveFrom?, status?,
 *   ingredients: Array<{ ingredientId, quantity, unit, prepLossPct? }>
 * }
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../_shared/errors"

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

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const item = await prisma.menuItem.findUnique({ where: { id: data.menuItemId } })
  if (!item) throw new NotFoundError("MenuItem", data.menuItemId)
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