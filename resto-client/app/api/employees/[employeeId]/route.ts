/**
 * @module employees
 * @path /api/employees/{employeeId}
 * @method GET
 * @summary Get an employee with roles — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: EmployeeDTO }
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
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ employeeId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
    const row = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { roles: { include: { role: true } } },
    })
    if (!row) {
      throw new Error("Employee not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module employees
 * @path /api/employees/{employeeId}
 * @method PATCH
 * @summary Update employee fields — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @body { displayName?, phone?, email?, status?, employmentType?, endDate?, skills? }
 *
 * @response 200 { success: true, data: EmployeeDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const updateData: Record<string, unknown> = { ...data }
    if (data.endDate !== undefined) updateData.endDate = data.endDate ? new Date(data.endDate) : null
    const row = await prisma.employee.update({ where: { id: employeeId }, data: updateData })
    return ok(serialize(row))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "startDate", "endDate", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}