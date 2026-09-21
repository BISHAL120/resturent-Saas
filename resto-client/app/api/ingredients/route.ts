/**
 * @module ingredients
 * @path /api/ingredients
 * @method GET
 * @summary List ingredients with stock
 *
 * @query {string} [branchId]
 * @query {string} [category]
 *
 * @response 200 { success: true, data: IngredientDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  category: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.category) where.category = q.category
  const rows = await prisma.ingredient.findMany({
    where,
    orderBy: { name: "asc" },
    include: { _count: { select: { stockMovements: true } } },
  })
  return ok(rows.map(serialize))
})

/**
 * @module ingredients
 * @path /api/ingredients
 * @method POST
 * @summary Create an ingredient
 *
 * @body {
 *   branchId, sku, name, category?, baseUnit, purchaseUnit?,
 *   conversionFactor?, reorderLevel?, reorderQty?, lastCostPerBase?,
 *   storageLocation?, shelfLifeDays?
 * }
 *
 * @response 201 { success: true, data: IngredientDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../_shared/errors"

const bodySchema = z.object({
  branchId: z.string().min(1),
  sku: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  category: z.string().max(60).optional(),
  baseUnit: z.string().min(1).max(20),
  purchaseUnit: z.string().max(20).optional(),
  conversionFactor: z.number().min(0.0001).default(1),
  reorderLevel: z.number().min(0).default(0),
  reorderQty: z.number().min(0).default(0),
  lastCostPerBase: z.number().min(0).default(0),
  storageLocation: z.string().max(120).optional(),
  shelfLifeDays: z.number().int().min(0).optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } })
  if (!branch) throw new NotFoundError("Branch", data.branchId)
  try {
    const row = await prisma.ingredient.create({ data: { ...data, status: "active" } })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
  } catch {
    throw new ConflictError("Ingredient SKU already exists in this branch")
  }
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}