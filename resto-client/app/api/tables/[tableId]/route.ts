/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method GET
 * @summary Get a table by ID
 *
 * @response 200 { success: true, data: TableDTO }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ tableId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { tableId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.table.findUnique({ where: { id: tableId } })
  if (!row) throw new NotFoundError("Table", tableId)
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})

/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method PATCH
 * @summary Update a table
 *
 * @body { label?, floorId?, capacity?, combinableGroup?, accessibilityFlags?,
 *         coordinates?, tableStatus?, status? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  label: z.string().min(1).max(40).optional(),
  floorId: z.string().nullable().optional(),
  capacity: z.number().int().min(1).max(50).optional(),
  combinableGroup: z.string().max(40).nullable().optional(),
  accessibilityFlags: z.record(z.string(), z.unknown()).nullable().optional(),
  coordinates: z.object({ x: z.number(), y: z.number() }).nullable().optional(),
  tableStatus: z
    .enum([
      "available",
      "reserved",
      "seating",
      "occupied",
      "bill_requested",
      "cleaning",
      "blocked",
    ])
    .optional(),
  status: z.string().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { tableId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData: Prisma.TableUpdateInput = {
    label: data.label,
    capacity: data.capacity,
    combinableGroup: data.combinableGroup,
    tableStatus: data.tableStatus,
    status: data.status,
  }
  if (data.floorId === null) updateData.floor = { disconnect: true }
  else if (data.floorId) updateData.floor = { connect: { id: data.floorId } }
  if (data.accessibilityFlags === null) updateData.accessibilityFlags = Prisma.JsonNull
  else if (data.accessibilityFlags) updateData.accessibilityFlags = data.accessibilityFlags as Prisma.InputJsonValue
  if (data.coordinates === null) updateData.coordinates = Prisma.JsonNull
  else if (data.coordinates) updateData.coordinates = data.coordinates as Prisma.InputJsonValue
  const row = await prisma.table.update({ where: { id: tableId }, data: updateData })
  return ok({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })
})

/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method DELETE
 * @summary Soft-delete a table
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { tableId } = await parseParams(ctx, paramsSchema)
  await prisma.table.update({
    where: { id: tableId },
    data: { deletedAt: new Date() },
  })
  return new Response(null, { status: 204 })
})