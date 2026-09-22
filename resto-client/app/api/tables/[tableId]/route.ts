/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method GET
 * @summary Get a table by ID — tenant-scoped
 *
 * @auth Better Auth session required; the table must belong to a branch in
 *       the active organization.
 *
 * @response 200 { success: true, data: TableDTO }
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

const paramsSchema = z.object({ tableId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { tableId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "table",
      id: tableId,
    })
    const row = await prisma.table.findUnique({ where: { id: tableId } })
    if (!row) throw new NotFoundError("Table", tableId)
    return ok({
      ...row,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
  }),
)

/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method PATCH
 * @summary Update a table — tenant-scoped
 *
 * @body { label?, floorId?, capacity?, combinableGroup?, accessibilityFlags?,
 *         coordinates?, tableStatus?, status? }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { tableId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "table",
      id: tableId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)

    // If a new floorId is provided, verify it lives in the same tenant.
    if (data.floorId) {
      await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
        table: "floor",
        id: data.floorId,
      })
    }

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
  }),
)

/**
 * @module tables
 * @path /api/tables/{tableId}
 * @method DELETE
 * @summary Soft-delete a table — tenant-scoped
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { tableId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "table",
      id: tableId,
    })
    await prisma.table.update({
      where: { id: tableId },
      data: { deletedAt: new Date() },
    })
    return new Response(null, { status: 204 })
  }),
)