/**
 * @module tables
 * @path /api/branches/{branchId}/tables
 * @method GET
 * @summary List tables for a branch (optionally filtered by floor)
 *
 * @query {string} [floorId]
 * @query {string} [tableStatus] - available|reserved|seating|occupied|bill_requested|cleaning|blocked
 *
 * @response 200 { success: true, data: { items: TableDTO[], nextCursor: string|null } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ branchId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  floorId: z.string().optional(),
  tableStatus: z.string().optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = { branchId }
  if (q.floorId) where.floorId = q.floorId
  if (q.tableStatus) where.tableStatus = q.tableStatus
  const rows = await prisma.table.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: [{ label: "asc" }],
  })
  return ok({
    items: rows.slice(0, q.limit).map(serializeTable),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module tables
 * @path /api/branches/{branchId}/tables
 * @method POST
 * @summary Create a table under a branch
 *
 * @body { label: string, floorId?: string, capacity?: number,
 *         combinableGroup?: string, accessibilityFlags?: object,
 *         coordinates?: { x: number, y: number } }
 *
 * @response 201 { success: true, data: TableDTO }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  label: z.string().min(1).max(40),
  floorId: z.string().optional(),
  capacity: z.number().int().min(1).max(50).default(2),
  combinableGroup: z.string().max(40).optional(),
  accessibilityFlags: z.record(z.string(), z.unknown()).optional(),
  coordinates: z
    .object({ x: z.number(), y: z.number() })
    .optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: branchId } })
  if (!branch) throw new NotFoundError("Branch", branchId)
  const dup = await prisma.table.findUnique({
    where: { branchId_label: { branchId, label: data.label } },
  })
  if (dup) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Table label already exists" } },
      { status: 409 },
    )
  }
  const row = await prisma.table.create({
    data: {
      ...data,
      branchId,
      accessibilityFlags: data.accessibilityFlags as Prisma.InputJsonValue | undefined,
      coordinates: data.coordinates as Prisma.InputJsonValue | undefined,
    },
  })
  return Response.json({ success: true, data: serializeTable(row) }, { status: 201 })
})

function serializeTable(r: {
  id: string
  branchId: string
  floorId: string | null
  label: string
  capacity: number
  combinableGroup: string | null
  accessibilityFlags: unknown
  coordinates: unknown
  tableStatus: string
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