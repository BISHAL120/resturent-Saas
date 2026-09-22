/**
 * @module table-sessions
 * @path /api/tables/{tableId}/sessions
 * @method GET
 * @summary List table sessions for a table — tenant-scoped
 *
 * @auth Better Auth session required; the table must belong to a branch in
 *       the active organization.
 *
 * @query {string} [status] - open|closed
 *
 * @response 200 { success: true, data: { items, nextCursor } }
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
  assertBranchChild2JumperInTenant,
} from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"
import { assertBranchInTenant } from "../../../_shared/tenant-assert"

const paramsSchema = z.object({ tableId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  status: z.enum(["open", "closed"]).optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { tableId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "table",
      id: tableId,
    })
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
  }),
)

/**
 * @module table-sessions
 * @path /api/tables/{tableId}/sessions
 * @method POST
 * @summary Open a new table session — tenant-scoped
 *
 * @description
 *   Fails with CONFLICT if a session is already open on this table.
 *
 * @body { branchId: string, guestCount?, primaryVisitorId?, primaryCustomerId?, openedByType?, openedById? }
 *
 * @response 201 { success: true, data: TableSessionDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  branchId: z.string().min(1),
  guestCount: z.number().int().min(1).max(50).optional(),
  primaryVisitorId: z.string().optional(),
  primaryCustomerId: z.string().optional(),
  openedByType: z.enum(["staff", "system", "visitor"]).default("staff"),
  openedById: z.string().optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { tableId } = await parseParams(ctx, paramsSchema)
    await assertBranchChild2JumperInTenant(ctx.tenant, prisma, {
      table: "table",
      id: tableId,
    })
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    // The branch on the session must match the table's branch in our tenant.
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)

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
  }),
)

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