/**
 * @module categories
 * @path /api/menus/{menuId}/categories
 * @method GET
 * @summary List categories in a menu (ordered)
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ menuId: z.string().min(1) })
const querySchema = paginationSchema

export const GET = withApi(async (req, ctx) => {
  const { menuId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const menu = await prisma.menu.findUnique({ where: { id: menuId } })
  if (!menu) throw new NotFoundError("Menu", menuId)
  const rows = await prisma.category.findMany({
    where: { menuId },
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: [{ position: "asc" }, { name: "asc" }],
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module categories
 * @path /api/menus/{menuId}/categories
 * @method POST
 * @summary Create a category in a menu
 *
 * @body { name: string, slug: string, description?, imageUrl?, position?,
 *         parentId?, visibility?, scheduleStart?, scheduleEnd? }
 *
 * @response 201 { success: true, data: CategoryDTO }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().max(500).optional(),
  imageUrl: z.string().url().optional(),
  position: z.number().int().min(0).default(0),
  parentId: z.string().optional(),
  visibility: z.enum(["visible", "hidden", "scheduled"]).default("visible"),
  scheduleStart: z.string().datetime().optional(),
  scheduleEnd: z.string().datetime().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { menuId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.category.create({
    data: {
      ...data,
      menuId,
      scheduleStart: data.scheduleStart ? new Date(data.scheduleStart) : undefined,
      scheduleEnd: data.scheduleEnd ? new Date(data.scheduleEnd) : undefined,
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: {
  id: string
  menuId: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  position: number
  visibility: string
  parentId: string | null
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}