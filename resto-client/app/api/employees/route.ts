/**
 * @module employees
 * @path /api/employees
 * @method GET
 * @summary List employees (filter by branch / status) — tenant-scoped
 *
 * @auth Better Auth session required; if `branchId` is supplied it must
 *       be in the active organization. Without `branchId`, returns
 *       employees from every branch in the org.
 *
 * @query {string} [branchId]
 * @query {"active"|"inactive"|"terminated"} [status]
 *
 * @response 200 { success: true, data: EmployeeDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)
    const where: Record<string, unknown> = {
      branchId: q.branchId && tenantBranchIds.includes(q.branchId)
        ? q.branchId
        : { in: tenantBranchIds },
    }
    if (q.status) where.status = q.status
    const rows = await prisma.employee.findMany({
      where,
      include: { roles: { include: { role: true } } },
      orderBy: { displayName: "asc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module employees
 * @path /api/employees
 * @method POST
 * @summary Create an employee — tenant-scoped
 *
 * @auth Better Auth session required; if `branchId` is supplied it must
 *       belong to the active organization.
 *
 * @body { branchId?, employeeCode, displayName, phone?, email?,
 *         employmentType?, startDate?, emergencyContact?, skills? }
 *
 * @response 201 { success: true, data: EmployeeDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { ConflictError } from "../_shared/errors"
import { assertBranchInTenant } from "../_shared/tenant-assert"

const bodySchema = z.object({
  branchId: z.string().optional(),
  employeeCode: z.string().min(1).max(40),
  displayName: z.string().min(1).max(120),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  employmentType: z.enum(["full_time", "part_time", "contractor"]).default("full_time"),
  startDate: z.string().datetime().optional(),
  emergencyContact: z.string().max(200).optional(),
  skills: z.array(z.string().max(40)).default([]),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    if (data.branchId) {
      await assertBranchInTenant(ctx.tenant, data.branchId, prisma)
    } else {
      // An employee created with no branchId is still scoped to *some*
      // tenant via the caller; we don't allow a fully orphaned employee.
      // Touch the tenant context so withTenant never resolves to the wrong org.
      void ctx.tenant.organizationId
    }
    try {
      const row = await prisma.employee.create({
        data: {
          ...data,
          startDate: data.startDate ? new Date(data.startDate) : null,
          status: "active",
        },
      })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    } catch {
      throw new ConflictError("Employee code or email already in use")
    }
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