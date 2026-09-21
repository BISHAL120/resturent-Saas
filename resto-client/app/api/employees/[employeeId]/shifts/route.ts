/**
 * @module employees
 * @path /api/employees/{employeeId}/shifts
 * @method GET
 * @summary List shifts for an employee (optional date range)
 *
 * @query {string} [from] - ISO datetime
 * @query {string} [to]   - ISO datetime
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"

const paramsSchema = z.object({ employeeId: z.string().min(1) })
const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = { employeeId }
  if (q.from || q.to) {
    where.startsAt = {}
    if (q.from) (where.startsAt as Record<string, Date>).gte = new Date(q.from)
    if (q.to) (where.startsAt as Record<string, Date>).lte = new Date(q.to)
  }
  const rows = await prisma.shift.findMany({
    where,
    orderBy: { startsAt: "asc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module employees
 * @path /api/employees/{employeeId}/shifts
 * @method POST
 * @summary Schedule a shift
 *
 * @body { branchId, startsAt, endsAt, role?, station?, notes? }
 *
 * @since 2026-09-21
 */
import { NotFoundError } from "../../../_shared/errors"

const bodySchema = z.object({
  branchId: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  role: z.string().max(40).optional(),
  station: z.string().max(40).optional(),
  notes: z.string().max(500).optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const employee = await prisma.employee.findUnique({ where: { id: employeeId } })
  if (!employee) throw new NotFoundError("Employee", employeeId)
  const start = new Date(data.startsAt)
  const end = new Date(data.endsAt)
  if (end <= start) throw new Error("endsAt must be after startsAt")
  const row = await prisma.shift.create({
    data: {
      branchId: data.branchId,
      employeeId,
      startsAt: start,
      endsAt: end,
      role: data.role,
      station: data.station,
      notes: data.notes,
      status: "scheduled",
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["startsAt", "endsAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}