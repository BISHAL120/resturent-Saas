/**
 * @module employees
 * @path /api/employees/{employeeId}
 * @method GET
 * @summary Get an employee with roles
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ employeeId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { roles: { include: { role: true } } },
  })
  if (!row) throw new NotFoundError("Employee", employeeId)
  return ok(serialize(row))
})

/**
 * @module employees
 * @path /api/employees/{employeeId}
 * @method PATCH
 * @summary Update employee fields
 *
 * @body { displayName?, phone?, email?, status?, employmentType?, endDate?, skills? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  displayName: z.string().min(1).max(120).optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  status: z.enum(["active", "inactive", "terminated"]).optional(),
  employmentType: z.enum(["full_time", "part_time", "contractor"]).optional(),
  endDate: z.string().datetime().nullable().optional(),
  skills: z.array(z.string().max(40)).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData: Record<string, unknown> = { ...data }
  if (data.endDate !== undefined) updateData.endDate = data.endDate ? new Date(data.endDate) : null
  const row = await prisma.employee.update({ where: { id: employeeId }, data: updateData })
  return ok(serialize(row))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "startDate", "endDate", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}