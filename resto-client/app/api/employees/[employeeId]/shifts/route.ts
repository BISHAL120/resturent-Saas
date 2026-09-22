/**
 * @module employees
 * @path /api/employees/{employeeId}/shifts
 * @method GET
 * @summary List shifts for an employee (optional date range) — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @query {string} [from] - ISO datetime
 * @query {string} [to]   - ISO datetime
 *
 * @response 200 { success: true, data: ShiftDTO[] }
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
  assertBranchChildInTenant,
} from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { assertBranchInTenant } from "../../../_shared/tenant-assert"

const paramsSchema = z.object({ employeeId: z.string().min(1) })
const querySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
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
  }),
)

/**
 * @module employees
 * @path /api/employees/{employeeId}/shifts
 * @method POST
 * @summary Schedule a shift — tenant-scoped
 *
 * @auth Better Auth session required; both the employee and the
 *       shift's branchId must belong to the active organization.
 *
 * @body { branchId, startsAt, endsAt, role?, station?, notes? }
 *
 * @response 201 { success: true, data: ShiftDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  branchId: z.string().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  role: z.string().max(40).optional(),
  station: z.string().max(40).optional(),
  notes: z.string().max(500).optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)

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
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["startsAt", "endsAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}