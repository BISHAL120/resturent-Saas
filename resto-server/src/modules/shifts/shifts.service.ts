/**
 * Employee shifts: admin schedule CRUD plus each staff member's own schedule.
 */
import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import {
  createShift,
  deleteShift,
  employeeForUser,
  findEmployee,
  findShift,
  listShifts,
  overlappingShift,
  updateShift,
  type ShiftRow,
} from "./shifts.repository"

const MAX_RANGE_DAYS = 90

export type ShiftDto = {
  id: string
  employeeId: string
  employeeName: string
  startsAt: Date
  endsAt: Date
  roleTitle: string | null
  station: string | null
  zone: string | null
  notes: string | null
  status: string
  createdAt: Date
}

function toDto(row: ShiftRow): ShiftDto {
  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeName: row.employee.name,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    roleTitle: row.roleTitle,
    station: row.station,
    zone: row.zone,
    notes: row.notes,
    status: row.status,
    createdAt: row.createdAt,
  }
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Member"
}

function parseDate(value: string, field: string): Date {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid date and time.", {
      fields: { [field]: "Use an ISO date-time." },
    })
  }
  return date
}

function parseRange(from?: string, to?: string): { from: Date; to: Date } {
  const now = Date.now()
  const start = from ? parseDate(from, "from") : new Date(now - 86_400_000)
  const end = to ? parseDate(to, "to") : new Date(now + 14 * 86_400_000)
  if (start >= end) {
    throw new AppError("VALIDATION_ERROR", "'from' must be before 'to'.")
  }
  if (end.getTime() - start.getTime() > MAX_RANGE_DAYS * 86_400_000) {
    throw new AppError("VALIDATION_ERROR", "The range cannot exceed 90 days.")
  }
  return { from: start, to: end }
}

function assertWindow(startsAt: Date, endsAt: Date): void {
  if (endsAt <= startsAt) {
    throw new AppError("VALIDATION_ERROR", "Shift end must be after its start.", {
      fields: { endsAt: "Must be after the start." },
    })
  }
}

export async function listAdminShiftPage(
  ctx: ApiContext,
  filters: { from?: string; to?: string; employeeId?: string },
): Promise<ShiftDto[]> {
  const range = parseRange(filters.from, filters.to)
  const rows = await listShifts(ctx.tenant.id, {
    ...range,
    employeeId: filters.employeeId,
  })
  return rows.map(toDto)
}

export async function listOwnShifts(
  ctx: ApiContext,
  filters: { from?: string; to?: string },
): Promise<ShiftDto[]> {
  if (!ctx.user) return []
  const employee = await employeeForUser(ctx.tenant.id, ctx.user)
  if (!employee) return []
  const range = parseRange(filters.from, filters.to)
  const rows = await listShifts(ctx.tenant.id, {
    ...range,
    employeeId: employee.id,
  })
  return rows.map(toDto)
}

export async function addShift(
  ctx: ApiContext,
  input: {
    employeeId: string
    startsAt: string
    endsAt: string
    roleTitle?: string
    station?: string
    zone?: string
    notes?: string
  },
  requestId: string,
): Promise<ShiftDto> {
  const employee = await findEmployee(ctx.tenant.id, input.employeeId)
  if (!employee) throw new AppError("NOT_FOUND", "Employee not found.")
  if (employee.status !== "active") {
    throw new AppError("STATE_CONFLICT", "This employee is inactive.")
  }

  const startsAt = parseDate(input.startsAt, "startsAt")
  const endsAt = parseDate(input.endsAt, "endsAt")
  assertWindow(startsAt, endsAt)

  const overlap = await overlappingShift(
    ctx.tenant.id,
    input.employeeId,
    startsAt,
    endsAt,
  )
  if (overlap) {
    throw new AppError(
      "STATE_CONFLICT",
      "This employee already has a shift in that window.",
    )
  }

  return prisma.$transaction(async (tx) => {
    const created = await createShift(ctx.tenant.id, {
      employeeId: input.employeeId,
      startsAt,
      endsAt,
      roleTitle: input.roleTitle,
      station: input.station,
      zone: input.zone,
      notes: input.notes,
      createdById: ctx.user?.id ?? null,
    })
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "shift.created",
      entityType: "Shift",
      entityId: created.id,
      after: { employeeId: input.employeeId, startsAt, endsAt },
      requestId,
    })
    return toDto(created)
  })
}

export async function editShift(
  ctx: ApiContext,
  shiftId: string,
  input: {
    startsAt?: string
    endsAt?: string
    roleTitle?: string | null
    station?: string | null
    zone?: string | null
    notes?: string | null
    status?: "scheduled" | "completed" | "cancelled"
  },
  requestId: string,
): Promise<ShiftDto> {
  const existing = await findShift(ctx.tenant.id, shiftId)
  if (!existing) throw new AppError("NOT_FOUND", "Shift not found.")

  const startsAt = input.startsAt
    ? parseDate(input.startsAt, "startsAt")
    : existing.startsAt
  const endsAt = input.endsAt ? parseDate(input.endsAt, "endsAt") : existing.endsAt
  assertWindow(startsAt, endsAt)

  if (input.status !== "cancelled" && existing.status !== "cancelled") {
    const overlap = await overlappingShift(
      ctx.tenant.id,
      existing.employeeId,
      startsAt,
      endsAt,
      shiftId,
    )
    if (overlap) {
      throw new AppError(
        "STATE_CONFLICT",
        "This employee already has a shift in that window.",
      )
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await updateShift(ctx.tenant.id, shiftId, {
      ...(input.startsAt ? { startsAt } : {}),
      ...(input.endsAt ? { endsAt } : {}),
      ...(input.roleTitle !== undefined ? { roleTitle: input.roleTitle } : {}),
      ...(input.station !== undefined ? { station: input.station } : {}),
      ...(input.zone !== undefined ? { zone: input.zone } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status ? { status: input.status } : {}),
    })
    if (!updated) throw new AppError("NOT_FOUND", "Shift not found.")

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "shift.updated",
      entityType: "Shift",
      entityId: shiftId,
      before: { startsAt: existing.startsAt, endsAt: existing.endsAt },
      after: { startsAt, endsAt, status: input.status },
      requestId,
    })
    return toDto(updated)
  })
}

export async function removeShift(
  ctx: ApiContext,
  shiftId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const existing = await findShift(ctx.tenant.id, shiftId)
  if (!existing) throw new AppError("NOT_FOUND", "Shift not found.")

  await prisma.$transaction(async (tx) => {
    await deleteShift(ctx.tenant.id, shiftId)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "shift.deleted",
      entityType: "Shift",
      entityId: shiftId,
      before: {
        employeeId: existing.employeeId,
        startsAt: existing.startsAt,
        endsAt: existing.endsAt,
      },
      requestId,
    })
  })
  return { deleted: true }
}
