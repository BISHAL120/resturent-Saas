/**
 * @module employees
 * @path /api/employees/{employeeId}/roles
 * @method POST
 * @summary Assign a role to an employee (optionally scoped to a branch)
 *
 * @body { roleId, branchId? }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError, ConflictError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ employeeId: z.string().min(1) })
const bodySchema = z.object({
  roleId: z.string().min(1),
  branchId: z.string().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const [employee, role] = await Promise.all([
    prisma.employee.findUnique({ where: { id: employeeId } }),
    prisma.role.findUnique({ where: { id: data.roleId } }),
  ])
  if (!employee) throw new NotFoundError("Employee", employeeId)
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
})

/**
 * @module employees
 * @path /api/employees/{employeeId}/roles
 * @method GET
 * @summary List active roles for an employee
 *
 * @since 2026-09-21
 */
export const GET = withApi(async (_req, ctx) => {
  const { employeeId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.employeeRole.findMany({
    where: { employeeId, revokedAt: null },
    include: { role: true },
  })
  return ok(rows)
})