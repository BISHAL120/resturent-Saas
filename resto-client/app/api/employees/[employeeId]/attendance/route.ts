/**
 * @module employees
 * @path /api/employees/{employeeId}/attendance
 * @method POST
 * @summary Clock-in / clock-out an attendance record — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @body {
 *   action: "clock_in"|"clock_out",
 *   shiftId?: string,
 *   notes?: string
 * }
 *
 * @response 201 { success: true, data: AttendanceRecordDTO }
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
  ConflictError,
} from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"
import { writeAudit } from "../../../_shared/audit"
import { readActor } from "../../../_shared/identity"

const paramsSchema = z.object({ employeeId: z.string().min(1) })
const bodySchema = z.object({
  action: z.enum(["clock_in", "clock_out"]),
  shiftId: z.string().optional(),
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

    if (data.action === "clock_in") {
      const open = await prisma.attendanceRecord.findFirst({
        where: { employeeId, clockOutAt: null },
      })
      if (open) throw new ConflictError("Employee already clocked in")
      const row = await prisma.attendanceRecord.create({
        data: {
          employeeId,
          shiftId: data.shiftId,
          clockInAt: new Date(),
          notes: data.notes,
          method: "manual",
        },
      })
      await writeAudit(prisma, readActor(req), {
        action: "attendance.clock_in",
        entityType: "Employee",
        entityId: employeeId,
      })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    }

    // clock_out
    const open = await prisma.attendanceRecord.findFirst({
      where: { employeeId, clockOutAt: null },
    })
    if (!open) throw new ConflictError("Employee is not clocked in")
    const row = await prisma.attendanceRecord.update({
      where: { id: open.id },
      data: { clockOutAt: new Date(), notes: data.notes ?? open.notes },
    })
    await writeAudit(prisma, readActor(req), {
      action: "attendance.clock_out",
      entityType: "Employee",
      entityId: employeeId,
    })
    return ok(serialize(row))
  }),
)

/**
 * @module employees
 * @path /api/employees/{employeeId}/attendance
 * @method GET
 * @summary List attendance records (most recent first) — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: { items, nextCursor } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const GET = withApi(
  withTenant(async (req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
    const q = parseQuery(req, paginationSchema)
    const rows = await prisma.attendanceRecord.findMany({
      where: { employeeId },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: { clockInAt: "desc" },
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["clockInAt", "clockOutAt", "createdAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}