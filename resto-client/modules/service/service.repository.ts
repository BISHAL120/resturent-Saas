import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const requestSelect = {
  id: true,
  type: true,
  status: true,
  note: true,
  tableId: true,
  tableSessionId: true,
  orderId: true,
  createdAt: true,
  acknowledgedAt: true,
  resolvedAt: true,
} as const

export function findRequest(organizationId: string, requestId: string) {
  return prisma.serviceRequest.findFirst({
    where: { id: requestId, organizationId },
    select: requestSelect,
  })
}

export type ServiceRequestRow = {
  id: string
  type: string
  status: string
  note: string | null
  tableId: string | null
  tableSessionId: string | null
  orderId: string | null
  createdAt: Date
  acknowledgedAt: Date | null
  resolvedAt: Date | null
}

export function createRequest(data: {
  organizationId: string
  branchId: string
  tableId?: string
  tableSessionId?: string
  orderId?: string
  type: "water" | "bill" | "assistance" | "cutlery"
  note?: string
  visitorId?: string
}) {
  return prisma.serviceRequest.create({
    data: {
      organizationId: data.organizationId,
      branchId: data.branchId,
      tableId: data.tableId,
      tableSessionId: data.tableSessionId,
      orderId: data.orderId,
      type: data.type,
      note: data.note,
      visitorId: data.visitorId,
    },
    select: requestSelect,
  })
}

export function listRequests(
  organizationId: string,
  filters: { status?: string },
  take: number,
  cursorWhere: Prisma.ServiceRequestWhereInput,
) {
  return prisma.serviceRequest.findMany({
    where: {
      organizationId,
      ...(filters.status ? { status: filters.status as never } : { status: { not: "resolved" } }),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: requestSelect,
  })
}

export async function updateRequest(
  organizationId: string,
  requestId: string,
  data: Prisma.ServiceRequestUpdateManyMutationInput,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const result = await db.serviceRequest.updateMany({
    where: { id: requestId, organizationId },
    data,
  })
  return result.count
}

export function tableLabels(organizationId: string, tableIds: string[]) {
  if (tableIds.length === 0) return Promise.resolve([] as Array<{ id: string; label: string }>)
  return prisma.table.findMany({
    where: { organizationId, id: { in: tableIds } },
    select: { id: true, label: true },
  })
}