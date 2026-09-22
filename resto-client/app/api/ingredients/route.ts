/**
 * @module ingredients
 * @path /api/ingredients
 * @method GET
 * @summary List ingredients with stock — tenant-scoped
 *
 * @auth Better Auth session required; branchId (if supplied) must be in
 *       the active organization.
 *
 * @query {string} [branchId]
 * @query {string} [category]
 *
 * @response 200 { success: true, data: IngredientDTO[] }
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
} from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  category: z.string().optional(),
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
    if (q.category) where.category = q.category

    const rows = await prisma.ingredient.findMany({
      where,
      orderBy: { name: "asc" },
      include: { _count: { select: { stockMovements: true } } },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module ingredients
 * @path /api/ingredients
 * @method POST
 * @summary Create an ingredient — tenant-scoped
 *
 * @auth Better Auth session required; the branchId must belong to the
 *       active organization.
 *
 * @body {
 *   branchId, sku, name, category?, baseUnit, purchaseUnit?,
 *   conversionFactor?, reorderLevel?, reorderQty?, lastCostPerBase?,
 *   storageLocation?, shelfLifeDays?
 * }
 *
 * @response 201 { success: true, data: IngredientDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { ConflictError } from "../_shared/errors"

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

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)
    try {
      const row = await prisma.ingredient.create({ data: { ...data, status: "active" } })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    } catch {
      throw new ConflictError("Ingredient SKU already exists in this branch")
    }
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