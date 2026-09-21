/**
 * @module employees
 * @path /api/employees
 * @method GET
 * @summary List employees (filter by branch / status)
 *
 * @query {string} [branchId]
 * @query {"active"|"inactive"|"terminated"} [status]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.status) where.status = q.status
  const rows = await prisma.employee.findMany({
    where,
    include: { roles: { include: { role: true } } },
    orderBy: { displayName: "asc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module employees
 * @path /api/employees
 * @method POST
 * @summary Create an employee
 *
 * @body { branchId?, employeeCode, displayName, phone?, email?,
 *         employmentType?, startDate?, emergencyContact?, skills? }
 *
 * @since 2026-09-21
 */
import { ConflictError } from "../_shared/errors"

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

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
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