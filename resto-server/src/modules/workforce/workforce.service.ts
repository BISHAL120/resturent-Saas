import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import {
  createEmployee,
  deleteEmployee,
  findEmployee,
  listEmployees,
  updateEmployee,
} from "./workforce.repository"

export type EmployeeDto = {
  id: string
  name: string
  email: string | null
  phone: string | null
  roleTitle: string
  employmentType: string
  hourlyRateMinor: number | null
  hiredAt: Date
  status: string
  createdAt: Date
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Admin"
}

function parseDate(value: string | undefined, field: string): Date | undefined {
  if (value === undefined) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid date.", {
      fields: { [field]: "Use an ISO date-time." },
    })
  }
  return date
}

export function getEmployees(ctx: ApiContext): Promise<EmployeeDto[]> {
  return listEmployees(ctx.tenant.id)
}

export async function addEmployee(
  ctx: ApiContext,
  input: {
    name: string
    email?: string
    phone?: string
    roleTitle: string
    employmentType?: "full_time" | "part_time" | "contract"
    hourlyRateMinor?: number | null
    hiredAt?: string
  },
  requestId: string,
): Promise<EmployeeDto> {
  const hiredAt = parseDate(input.hiredAt, "hiredAt")

  return prisma.$transaction(async (tx) => {
    const created = await createEmployee(ctx.tenant.id, { ...input, hiredAt })
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "employee.created",
      entityType: "Employee",
      entityId: created.id,
      after: created,
      requestId,
    })
    return created
  })
}

export async function editEmployee(
  ctx: ApiContext,
  employeeId: string,
  input: {
    name?: string
    email?: string
    phone?: string
    roleTitle?: string
    employmentType?: "full_time" | "part_time" | "contract"
    hourlyRateMinor?: number | null
    hiredAt?: string
    status?: "active" | "inactive"
  },
  requestId: string,
): Promise<EmployeeDto> {
  const before = await findEmployee(ctx.tenant.id, employeeId)
  if (!before) throw new AppError("NOT_FOUND", "Employee not found.")

  const { hiredAt, ...rest } = input
  const data = {
    ...rest,
    ...(hiredAt !== undefined ? { hiredAt: parseDate(hiredAt, "hiredAt") } : {}),
  }

  return prisma.$transaction(async (tx) => {
    const after = await updateEmployee(ctx.tenant.id, employeeId, data)
    if (!after) throw new AppError("NOT_FOUND", "Employee not found.")

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "employee.updated",
      entityType: "Employee",
      entityId: employeeId,
      before,
      after: data,
      requestId,
    })
    return after
  })
}

export async function removeEmployee(
  ctx: ApiContext,
  employeeId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const before = await findEmployee(ctx.tenant.id, employeeId)
  if (!before) throw new AppError("NOT_FOUND", "Employee not found.")

  await prisma.$transaction(async (tx) => {
    await deleteEmployee(ctx.tenant.id, employeeId)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "employee.deleted",
      entityType: "Employee",
      entityId: employeeId,
      before,
      requestId,
    })
  })
  return { deleted: true }
}