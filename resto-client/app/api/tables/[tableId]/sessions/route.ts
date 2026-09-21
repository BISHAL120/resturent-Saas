/**
 * @module table-sessions
 * @path /api/tables/{tableId}/sessions
 * @method GET
 * @summary List table sessions for a table
 *
 * @query {string} [status] - open|closed
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ tableId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  status: z.enum(["open", "closed"]).optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { tableId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = { tableId }
  if (q.status) where.status = q.status
  const rows = await prisma.tableSession.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { openedAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module table-sessions
 * @path /api/tables/{tableId}/sessions
 * @method POST
 * @summary Open a new table session
 *
 * Fails with CONFLICT if a session is already open on this table.
 *
 * @body { branchId: string, guestCount?, primaryVisitorId?, primaryCustomerId?, openedByType?, openedById? }
 *
 * @response 201 { success: true, data: TableSessionDTO }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  branchId: z.string().min(1),
  guestCount: z.number().int().min(1).max(50).optional(),
  primaryVisitorId: z.string().optional(),
  primaryCustomerId: z.string().optional(),
  openedByType: z.enum(["staff", "system", "visitor"]).default("staff"),
  openedById: z.string().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { tableId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const existing = await prisma.tableSession.findFirst({
    where: { tableId, status: "open" },
  })
  if (existing) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Table already has an open session" } },
      { status: 409 },
    )
  }
  const row = await prisma.tableSession.create({
    data: {
      tableId,
      branchId: data.branchId,
      guestCount: data.guestCount,
      primaryVisitorId: data.primaryVisitorId,
      primaryCustomerId: data.primaryCustomerId,
      openedByType: data.openedByType,
      openedById: data.openedById,
    },
  })
  // Mark table as occupied
  await prisma.table.update({
    where: { id: tableId },
    data: { tableStatus: "occupied" },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: {
  id: string
  branchId: string
  tableId: string
  guestCount: number | null
  primaryVisitorId: string | null
  primaryCustomerId: string | null
  openedByType: string
  openedAt: Date
  closedAt: Date | null
  status: string
}) {
  return {
    ...r,
    openedAt: r.openedAt.toISOString(),
    closedAt: r.closedAt?.toISOString() ?? null,
  }
}