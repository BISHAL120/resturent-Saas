import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  roleTitle: true,
  employmentType: true,
  hourlyRateMinor: true,
  hiredAt: true,
  status: true,
  createdAt: true,
} as const

export function listEmployees(organizationId: string) {
  return prisma.employee.findMany({
    where: { organizationId },
    orderBy: [{ hiredAt: "desc" }, { name: "asc" }],
    select: employeeSelect,
  })
}

export function findEmployee(organizationId: string, employeeId: string) {
  return prisma.employee.findFirst({
    where: { id: employeeId, organizationId },
    select: employeeSelect,
  })
}

export function createEmployee(
  organizationId: string,
  data: {
    name: string
    email?: string
    phone?: string
    roleTitle: string
    employmentType?: "full_time" | "part_time" | "contract"
    hourlyRateMinor?: number | null
    hiredAt?: Date | null
  },
) {
  return prisma.employee.create({
    data: {
      organizationId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      roleTitle: data.roleTitle,
      employmentType: data.employmentType ?? "full_time",
      hourlyRateMinor: data.hourlyRateMinor ?? null,
      hiredAt: data.hiredAt ?? new Date(),
    },
    select: employeeSelect,
  })
}

export async function updateEmployee(
  organizationId: string,
  employeeId: string,
  data: Prisma.EmployeeUpdateManyMutationInput,
) {
  const result = await prisma.employee.updateMany({
    where: { id: employeeId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findEmployee(organizationId, employeeId)
}

export async function deleteEmployee(
  organizationId: string,
  employeeId: string,
): Promise<number> {
  const result = await prisma.employee.deleteMany({
    where: { id: employeeId, organizationId },
  })
  return result.count
}
