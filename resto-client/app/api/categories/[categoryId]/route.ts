/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method GET
 * @summary Get a category by ID
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ categoryId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { categoryId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.category.findUnique({ where: { id: categoryId } })
  if (!row) throw new NotFoundError("Category", categoryId)
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})

/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method PATCH
 * @summary Update a category
 *
 * @body { name?, slug?, description?, imageUrl?, position?, parentId?, visibility?, scheduleStart?, scheduleEnd? }
 *
 * @since 2026-09-21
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

export const PATCH = withApi(async (req, ctx) => {
  const { categoryId } = await parseParams(ctx, paramsSchema)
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
})

/**
 * @module categories
 * @path /api/categories/{categoryId}
 * @method DELETE
 * @summary Soft-delete a category (set visibility=hidden)
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { categoryId } = await parseParams(ctx, paramsSchema)
  await prisma.category.update({
    where: { id: categoryId },
    data: { visibility: "hidden" },
  })
  return new Response(null, { status: 204 })
})