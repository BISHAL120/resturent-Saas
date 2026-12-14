import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const shiftSelect = {
  id: true,
  employeeId: true,
  startsAt: true,
  endsAt: true,
  roleTitle: true,
  station: true,
  zone: true,
  notes: true,
  status: true,
  createdAt: true,
  employee: { select: { name: true, email: true } },
} as const

export type ShiftRow = Prisma.ShiftGetPayload<{ select: typeof shiftSelect }>

export function findShift(organizationId: string, shiftId: string) {
  return prisma.shift.findFirst({
    where: { id: shiftId, organizationId },
    select: shiftSelect,
  })
}

export function findEmployee(organizationId: string, employeeId: string) {
  return prisma.employee.findFirst({
    where: { id: employeeId, organizationId },
    select: { id: true, name: true, email: true, status: true },
  })
}

export function employeeForUser(
  organizationId: string,
  user: { id: string; email: string },
) {
  return prisma.employee.findFirst({
    where: {
      organizationId,
      OR: [{ userId: user.id }, { email: user.email }],
    },
    select: { id: true, name: true },
  })
}

export function listShifts(
  organizationId: string,
  filters: { from: Date; to: Date; employeeId?: string },
) {
  return prisma.shift.findMany({
    where: {
      organizationId,
      ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
      startsAt: { lt: filters.to },
      endsAt: { gt: filters.from },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take: 500,
    select: shiftSelect,
  })
}

export function overlappingShift(
  organizationId: string,
  employeeId: string,
  startsAt: Date,
  endsAt: Date,
  excludeId?: string,
) {
  return prisma.shift.findFirst({
    where: {
      organizationId,
      employeeId,
      status: { not: "cancelled" },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  })
}

export function createShift(
  organizationId: string,
  data: {
    employeeId: string
    startsAt: Date
    endsAt: Date
    roleTitle?: string
    station?: string
    zone?: string
    notes?: string
    createdById: string | null
  },
) {
  return prisma.shift.create({
    data: { organizationId, ...data },
    select: shiftSelect,
  })
}

export async function updateShift(
  organizationId: string,
  shiftId: string,
  data: Prisma.ShiftUpdateManyMutationInput,
) {
  const result = await prisma.shift.updateMany({
    where: { id: shiftId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findShift(organizationId, shiftId)
}

export async function deleteShift(
  organizationId: string,
  shiftId: string,
): Promise<number> {
  const result = await prisma.shift.deleteMany({
    where: { id: shiftId, organizationId },
  })
  return result.count
}
