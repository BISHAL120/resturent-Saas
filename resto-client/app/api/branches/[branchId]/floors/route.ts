/**
 * @module floors
 * @path /api/branches/{branchId}/floors
 * @method GET
 * @summary List floors for a branch (tenant-scoped)
 *
 * @auth Better Auth session required; the branch must belong to the active
 *       organization.
 *
 * @response 200 { success: true, data: { items: FloorDTO[], nextCursor: string|null } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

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
const querySchema = paginationSchema

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const q = parseQuery(req, querySchema)
    const rows = await prisma.floor.findMany({
      where: { branchId },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    })
    return ok({
      items: rows.slice(0, q.limit).map(serializeFloor),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

/**
 * @module floors
 * @path /api/branches/{branchId}/floors
 * @method POST
 * @summary Create a floor under a branch (tenant-scoped)
 *
 * @body { name: string, position?: number, layout?: object }
 *
 * @response 201 { success: true, data: FloorDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  name: z.string().min(1).max(120),
  position: z.number().int().min(0).default(0),
  layout: z.record(z.string(), z.unknown()).optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    const row = await prisma.floor.create({
      data: {
        ...data,
        branchId,
        layout: data.layout as Prisma.InputJsonValue | undefined,
      },
    })
    return Response.json({ success: true, data: serializeFloor(row) }, { status: 201 })
  }),
)

function serializeFloor(r: {
  id: string
  branchId: string
  name: string
  position: number
  layout: unknown
  status: string
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}
