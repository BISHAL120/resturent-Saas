/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method GET
 * @summary Get a floor by ID
 *
 * @response 200 { success: true, data: FloorDTO }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ floorId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { floorId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.floor.findUnique({ where: { id: floorId } })
  if (!row) throw new NotFoundError("Floor", floorId)
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})

/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method PATCH
 * @summary Update a floor
 *
 * @body { name?, position?, layout?, status? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  position: z.number().int().min(0).optional(),
  layout: z.record(z.string(), z.unknown()).nullable().optional(),
  status: z.string().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { floorId } = await parseParams(ctx, paramsSchema)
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
})

/**
 * @module floors
 * @path /api/floors/{floorId}
 * @method DELETE
 * @summary Soft-delete a floor
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { floorId } = await parseParams(ctx, paramsSchema)
  await prisma.floor.update({
    where: { id: floorId },
    data: { deletedAt: new Date() },
  })
  return new Response(null, { status: 204 })
})