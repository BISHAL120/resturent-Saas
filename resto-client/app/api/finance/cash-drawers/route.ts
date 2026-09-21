/**
 * @module finance
 * @path /api/finance/cash-drawers
 * @method GET
 * @summary List cash drawers
 *
 * @query {string} [branchId]
 * @query {"open"|"closed"|"reconciled"} [status]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../_shared"
import { parseQuery } from "../../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.status) where.status = q.status
  const rows = await prisma.cashDrawer.findMany({
    where,
    orderBy: { openedAt: "desc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module finance
 * @path /api/finance/cash-drawers
 * @method POST
 * @summary Open a new cash drawer for a branch/staff
 *
 * @body { branchId, staffId?, openingFloat: number }
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../../_shared/errors"

const bodySchema = z.object({
  branchId: z.string().min(1),
  staffId: z.string().optional(),
  openingFloat: z.number().int().min(0),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } })
  if (!branch) throw new NotFoundError("Branch", data.branchId)

  // Only one open drawer per branch at a time
  const existing = await prisma.cashDrawer.findFirst({
    where: { branchId: data.branchId, status: "open" },
  })
  if (existing) throw new ConflictError("Branch already has an open cash drawer")

  const row = await prisma.cashDrawer.create({
    data: {
      branchId: data.branchId,
      staffId: data.staffId,
      openingFloat: data.openingFloat,
      status: "open",
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["openedAt", "closedAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}