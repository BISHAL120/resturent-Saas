/**
 * @module menus
 * @path /api/branches/{branchId}/menus
 * @method GET
 * @summary List menus for a branch — tenant-scoped
 *
 * @auth Better Auth session required; the branch must belong to the active
 *       organization.
 *
 * @response 200 { success: true, data: { items: MenuDTO[], nextCursor: string|null } }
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
} from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ branchId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  status: z.enum(["draft", "active", "archived"]).optional(),
  orderingMode: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const q = parseQuery(req, querySchema)
    const where: Record<string, unknown> = { branchId }
    if (q.status) where.status = q.status
    if (q.orderingMode) where.orderingMode = q.orderingMode
    const rows = await prisma.menu.findMany({
      where,
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

/**
 * @module menus
 * @path /api/branches/{branchId}/menus
 * @method POST
 * @summary Create a new menu — tenant-scoped
 *
 * @body { name: string, locale?: string, orderingMode?: string,
 *         scheduleStart?, scheduleEnd?, isDefault?: boolean }
 *
 * @response 201 { success: true, data: MenuDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  name: z.string().min(1).max(120),
  locale: z.string().max(10).default("en"),
  orderingMode: z.enum(["dine_in", "pickup", "delivery", "all"]).default("dine_in"),
  scheduleStart: z.string().datetime().optional(),
  scheduleEnd: z.string().datetime().optional(),
  isDefault: z.boolean().default(false),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    const row = await prisma.menu.create({
      data: {
        ...data,
        branchId,
        scheduleStart: data.scheduleStart ? new Date(data.scheduleStart) : undefined,
        scheduleEnd: data.scheduleEnd ? new Date(data.scheduleEnd) : undefined,
      },
    })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
  }),
)

function serialize(r: {
  id: string
  branchId: string
  name: string
  locale: string
  orderingMode: string
  status: string
  isDefault: boolean
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}
