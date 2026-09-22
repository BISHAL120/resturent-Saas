/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method GET
 * @summary Get a category by ID — tenant-scoped
 *
 * @auth Better Auth session required; the category must belong to a menu
 *       whose branch is in the active organization.
 *
 * @response 200 { success: true, data: CategoryDTO }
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
  assertCategoryInTenant,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ categoryId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { categoryId } = await parseParams(ctx, paramsSchema)
    await assertCategoryInTenant(ctx.tenant, prisma, categoryId)
    const row = await prisma.category.findUnique({ where: { id: categoryId } })
    if (!row) throw new Error("Category vanished mid-check") // unreachable after assert
    return ok({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
  }),
)

/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method PATCH
 * @summary Update a category — tenant-scoped
 *
 * @body { name?, slug?, description?, imageUrl?, position?, parentId?, visibility?, scheduleStart?, scheduleEnd? }
 *
 * @response 200 { success: true, data: CategoryDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  slug: z.string().min(1).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  position: z.number().int().min(0).optional(),
  parentId: z.string().nullable().optional(),
  visibility: z.enum(["visible", "hidden", "scheduled"]).optional(),
  scheduleStart: z.string().datetime().nullable().optional(),
  scheduleEnd: z.string().datetime().nullable().optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { categoryId } = await parseParams(ctx, paramsSchema)
    await assertCategoryInTenant(ctx.tenant, prisma, categoryId)
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const updateData: Record<string, unknown> = { ...data }
    if (data.scheduleStart !== undefined) {
      updateData.scheduleStart = data.scheduleStart ? new Date(data.scheduleStart) : null
    }
    if (data.scheduleEnd !== undefined) {
      updateData.scheduleEnd = data.scheduleEnd ? new Date(data.scheduleEnd) : null
    }
    const row = await prisma.category.update({ where: { id: categoryId }, data: updateData })
    return ok({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })
  }),
)

/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method DELETE
 * @summary Soft-delete a category (set visibility=hidden) — tenant-scoped
 *
 * @response 204 (no content)
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { categoryId } = await parseParams(ctx, paramsSchema)
    await assertCategoryInTenant(ctx.tenant, prisma, categoryId)
    await prisma.category.update({
      where: { id: categoryId },
      data: { visibility: "hidden" },
    })
    return new Response(null, { status: 204 })
  }),
)
