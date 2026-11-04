import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const customerSelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  notes: true,
  marketingOptIn: true,
  totalSpentMinor: true,
  visitCount: true,
  lastVisitAt: true,
  createdAt: true,
} as const

export function listCustomers(
  organizationId: string,
  query: string | undefined,
  take: number,
  cursorWhere: Prisma.CustomerWhereInput,
) {
  const search = query
    ? {
        OR: [
          { name: { contains: query, mode: "insensitive" as const } },
          { phone: { contains: query } },
          { email: { contains: query, mode: "insensitive" as const } },
        ],
      }
    : {}
  return prisma.customer.findMany({
    where: { organizationId, ...search, ...cursorWhere },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: customerSelect,
  })
}

export function findCustomer(organizationId: string, customerId: string) {
  return prisma.customer.findFirst({
    where: { id: customerId, organizationId },
    select: customerSelect,
  })
}

export async function updateCustomer(
  organizationId: string,
  customerId: string,
  data: Prisma.CustomerUpdateManyMutationInput,
) {
  const result = await prisma.customer.updateMany({
    where: { id: customerId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findCustomer(organizationId, customerId)
}
