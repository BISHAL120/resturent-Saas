/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method GET
 * @summary Get a floor by ID — tenant-scoped
 *
 * @auth Better Auth session required; the floor must belong to a branch in
 *       the active organization.
 *
 * @response 200 { success: true, data: FloorDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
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
  assertBranchChild2JumperInTenant,
  NotFoundError,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ floorId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { floorId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "floor",
      id: floorId,
    })
    const row = await prisma.floor.findUnique({ where: { id: floorId } })
    if (!row) throw new NotFoundError("Floor", floorId)
    return ok({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
  }),
)

/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method PATCH
 * @summary Update a floor — tenant-scoped
 *
 * @body { name?, position?, layout?, status? }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  position: z.number().int().min(0).optional(),
  layout: z.record(z.string(), z.unknown()).nullable().optional(),
  status: z.string().optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { floorId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "floor",
      id: floorId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const updateData: Prisma.FloorUpdateInput = {
      name: data.name,
      position: data.position,
      status: data.status,
    }
    if (data.layout === null) updateData.layout = Prisma.JsonNull
    else if (data.layout) updateData.layout = data.layout as Prisma.InputJsonValue
    const row = await prisma.floor.update({ where: { id: floorId }, data: updateData })
    return ok({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })
  }),
)

/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method DELETE
 * @summary Soft-delete a floor — tenant-scoped
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { floorId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "floor",
      id: floorId,
    })
    await prisma.floor.update({
      where: { id: floorId },
      data: { deletedAt: new Date() },
    })
    return new Response(null, { status: 204 })
  }),
)