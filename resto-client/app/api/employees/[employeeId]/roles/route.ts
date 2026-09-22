/**
 * @module employees
 * @path /api/employees/{employeeId}/roles
 * @method POST
 * @summary Assign a role to an employee (optionally scoped to a branch)
 *        — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization. If `branchId` is provided, it must also
 *       be in the active org.
 *
 * @body { roleId, branchId? }
 *
 * @response 201 { success: true, data: EmployeeRoleDTO }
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
  NotFoundError,
} from "../../../_shared"
import { parseParams } from "../../../_shared/validate"
import { assertBranchInTenant } from "../../../_shared/tenant-assert"

const paramsSchema = z.object({ employeeId: z.string().min(1) })
const bodySchema = z.object({
  roleId: z.string().min(1),
  branchId: z.string().optional(),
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
    if (data.branchId) {
      await assertBranchInTenant(ctx.tenant, data.branchId, prisma)
    }
    const role = await prisma.role.findUnique({ where: { id: data.roleId } })
    if (!role) throw new NotFoundError("Role", data.roleId)
    try {
      const row = await prisma.employeeRole.create({
        data: { employeeId, roleId: data.roleId, branchId: data.branchId },
        include: { role: true },
      })
      return Response.json({ success: true, data: row }, { status: 201 })
    } catch {
      throw new ConflictError("Employee already has this role at that scope")
    }
  }),
)

/**
 * @module employees
 * @path /api/employees/{employeeId}/roles
 * @method GET
 * @summary List active roles for an employee — tenant-scoped
 *
 * @auth Better Auth session required; the employee must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: EmployeeRoleDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { employeeId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "employee",
      id: employeeId,
    })
    const rows = await prisma.employeeRole.findMany({
      where: { employeeId, revokedAt: null },
      include: { role: true },
    })
    return ok(rows)
  }),
)