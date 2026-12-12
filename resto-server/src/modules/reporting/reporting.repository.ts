import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

export function orderTotals(organizationId: string, from: Date, to: Date) {
  return prisma.order.aggregate({
    where: {
      organizationId,
      placedAt: { gte: from, lt: to },
      status: { not: "cancelled" },
    },
    _count: { _all: true },
    _sum: {
      totalMinor: true,
      taxMinor: true,
      tipMinor: true,
      discountMinor: true,
    },
  })
}

export function paymentTotals(organizationId: string, from: Date, to: Date) {
  return prisma.payment.groupBy({
    by: ["method", "type"],
    where: {
      organizationId,
      createdAt: { gte: from, lt: to },
      status: "captured",
    },
    _sum: { amountMinor: true },
    _count: { _all: true },
  })
}

export type DailySalesRow = { day: Date; orders: number; grossMinor: number }

export function dailySales(organizationId: string, from: Date, to: Date) {
  return prisma.$queryRaw<DailySalesRow[]>(Prisma.sql`
    SELECT date_trunc('day', "placedAt") AS day,
           COUNT(*)::int AS orders,
           COALESCE(SUM("totalMinor"), 0)::int AS "grossMinor"
    FROM "Order"
    WHERE "organizationId" = ${organizationId}
      AND "placedAt" >= (${from} AT TIME ZONE 'UTC')
      AND "placedAt" < (${to} AT TIME ZONE 'UTC')
      AND "status"::text <> 'cancelled'
    GROUP BY 1
    ORDER BY 1 ASC
    LIMIT 366
  `)
}

export type MenuSaleRow = {
  menuItemId: string | null
  quantity: number
  revenueMinor: number
}

export function menuSales(organizationId: string, from: Date, to: Date) {
  return prisma.orderItem.groupBy({
    by: ["menuItemId"],
    where: {
      organizationId,
      order: {
        placedAt: { gte: from, lt: to },
        status: { not: "cancelled" },
      },
    },
    _sum: { quantity: true, lineTotalMinor: true },
    orderBy: { _sum: { lineTotalMinor: "desc" } },
    take: 20,
  })
}

export function menuNames(organizationId: string, ids: string[]) {
  return prisma.menuItem.findMany({
    where: { organizationId, id: { in: ids } },
    select: { id: true, name: true },
  })
}

export function listAuditLogs(
  organizationId: string,
  filters: { action?: string; entityType?: string; actorId?: string },
  from: Date | undefined,
  to: Date | undefined,
  take: number,
  cursorWhere: Prisma.AuditLogWhereInput,
) {
  return prisma.auditLog.findMany({
    where: {
      organizationId,
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.actorId ? { actorId: filters.actorId } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lt: to } : {}),
            },
          }
        : {}),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true,
      actorId: true,
      actorRole: true,
      action: true,
      entityType: true,
      entityId: true,
      requestId: true,
      createdAt: true,
    },
  })
}