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

export function listBranches(organizationId: string) {
  return prisma.branch.findMany({
    where: { organizationId },
    select: { id: true, name: true, currency: true },
    orderBy: { name: "asc" },
  })
}

/** Order totals grouped by branch, status and channel for one period. */
export type BranchOrderGroupRow = {
  branchId: string
  status: string
  channel: string
  _count: { _all: number }
  _sum: {
    subtotalMinor: number | null
    discountMinor: number | null
    totalMinor: number | null
  }
}

export async function branchOrderGroups(
  organizationId: string,
  from: Date,
  to: Date,
): Promise<BranchOrderGroupRow[]> {
  const rows = await prisma.order.groupBy({
    by: ["branchId", "status", "channel"],
    where: {
      organizationId,
      placedAt: { gte: from, lt: to },
    },
    _count: { _all: true },
    _sum: {
      subtotalMinor: true,
      discountMinor: true,
      totalMinor: true,
    },
  })
  return rows
}

export type BranchItemRow = {
  branchId: string
  menuItemId: string | null
  name: string
  quantity: number
  revenueMinor: number
}

/** Item quantities and revenue grouped by branch and menu item for a period. */
export function branchItemTotals(organizationId: string, from: Date, to: Date) {
  return prisma.$queryRaw<BranchItemRow[]>(Prisma.sql`
    SELECT o."branchId" AS "branchId",
           oi."menuItemId" AS "menuItemId",
           MAX(oi."nameSnapshot") AS name,
           SUM(oi."quantity")::int AS quantity,
           COALESCE(SUM(oi."lineTotalMinor"), 0)::int AS "revenueMinor"
    FROM "OrderItem" oi
    JOIN "Order" o ON o."id" = oi."orderId"
    WHERE oi."organizationId" = ${organizationId}
      AND o."organizationId" = ${organizationId}
      AND o."placedAt" >= (${from} AT TIME ZONE 'UTC')
      AND o."placedAt" < (${to} AT TIME ZONE 'UTC')
      AND o."status"::text <> 'cancelled'
    GROUP BY o."branchId", oi."menuItemId",
             CASE WHEN oi."menuItemId" IS NULL THEN oi."nameSnapshot" ELSE '' END
  `)
}

export type BranchPaymentRow = {
  branchId: string
  type: string
  method: string
  count: number
  totalMinor: number
}

/** Captured payments and refunds grouped by branch, type and method. */
export function branchPayments(organizationId: string, from: Date, to: Date) {
  return prisma.$queryRaw<BranchPaymentRow[]>(Prisma.sql`
    SELECT o."branchId" AS "branchId",
           p."type"::text AS type,
           p."method"::text AS method,
           COUNT(*)::int AS "count",
           COALESCE(SUM(p."amountMinor"), 0)::int AS "totalMinor"
    FROM "Payment" p
    JOIN "Order" o ON o."id" = p."orderId"
    WHERE p."organizationId" = ${organizationId}
      AND o."organizationId" = ${organizationId}
      AND p."createdAt" >= (${from} AT TIME ZONE 'UTC')
      AND p."createdAt" < (${to} AT TIME ZONE 'UTC')
      AND p."status"::text = 'captured'
    GROUP BY o."branchId", p."type", p."method"
  `)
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
