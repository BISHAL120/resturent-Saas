import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  dailySales,
  listAuditLogs,
  menuNames,
  menuSales,
  orderTotals,
  paymentTotals,
} from "./reporting.repository"

const MAX_RANGE_DAYS = 366

export type Range = { from: Date; to: Date }

export function parseRange(from?: string, to?: string, now = new Date()): Range {
  const end = to ? new Date(to) : now
  const start = from ? new Date(from) : new Date(end.getTime() - 24 * 3600_000)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid date range.", {
      fields: { from: "Use an ISO date-time." },
    })
  }
  if (start >= end) {
    throw new AppError("VALIDATION_ERROR", "'from' must be before 'to'.")
  }
  if (end.getTime() - start.getTime() > MAX_RANGE_DAYS * 24 * 3600_000) {
    throw new AppError("VALIDATION_ERROR", "The range cannot exceed 366 days.")
  }
  return { from: start, to: end }
}

export async function financeSummary(
  ctx: ApiContext,
  range: Range,
): Promise<{
  from: Date
  to: Date
  orders: { count: number; grossMinor: number; taxMinor: number; tipMinor: number; discountMinor: number }
  payments: {
    capturedMinor: number
    refundedMinor: number
    netMinor: number
    methods: Array<{ method: string; count: number; totalMinor: number }>
  }
}> {
  const [orders, payments] = await Promise.all([
    orderTotals(ctx.tenant.id, range.from, range.to),
    paymentTotals(ctx.tenant.id, range.from, range.to),
  ])

  let capturedMinor = 0
  let refundedMinor = 0
  const methods = new Map<string, { method: string; count: number; totalMinor: number }>()

  for (const row of payments) {
    const amount = row._sum.amountMinor ?? 0
    if (row.type === "payment") {
      capturedMinor += amount
      const entry = methods.get(row.method) ?? {
        method: row.method,
        count: 0,
        totalMinor: 0,
      }
      entry.count += row._count._all
      entry.totalMinor += amount
      methods.set(row.method, entry)
    } else {
      refundedMinor += amount
    }
  }

  return {
    from: range.from,
    to: range.to,
    orders: {
      count: orders._count._all,
      grossMinor: orders._sum.totalMinor ?? 0,
      taxMinor: orders._sum.taxMinor ?? 0,
      tipMinor: orders._sum.tipMinor ?? 0,
      discountMinor: orders._sum.discountMinor ?? 0,
    },
    payments: {
      capturedMinor,
      refundedMinor,
      netMinor: capturedMinor - refundedMinor,
      methods: [...methods.values()].sort((a, b) => b.totalMinor - a.totalMinor),
    },
  }
}

export async function salesReport(ctx: ApiContext, range: Range) {
  const rows = await dailySales(ctx.tenant.id, range.from, range.to)
  return {
    from: range.from,
    to: range.to,
    days: rows.map((row) => ({
      date: row.day.toISOString().slice(0, 10),
      orders: Number(row.orders),
      grossMinor: Number(row.grossMinor),
    })),
  }
}

export async function menuReport(ctx: ApiContext, range: Range) {
  const rows = await menuSales(ctx.tenant.id, range.from, range.to)
  const ids = rows
    .map((row) => row.menuItemId)
    .filter((id): id is string => Boolean(id))
  const names = await menuNames(ctx.tenant.id, ids)
  const byId = new Map(names.map((item) => [item.id, item.name]))

  return {
    from: range.from,
    to: range.to,
    items: rows.map((row) => ({
      menuItemId: row.menuItemId,
      name: row.menuItemId ? byId.get(row.menuItemId) ?? "(deleted item)" : "(deleted item)",
      quantity: Number(row._sum.quantity ?? 0),
      revenueMinor: Number(row._sum.lineTotalMinor ?? 0),
    })),
  }
}

export async function auditLogPage(
  ctx: ApiContext,
  filters: {
    action?: string
    entityType?: string
    actorId?: string
    from?: string
    to?: string
    limit?: number
    cursor?: string
  },
) {
  const { from, to } = parseOptionalRange(filters.from, filters.to)
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listAuditLogs(
    ctx.tenant.id,
    { action: filters.action, entityType: filters.entityType, actorId: filters.actorId },
    from,
    to,
    limit + 1,
    afterCursor(cursor),
  )
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page[page.length - 1]
  return {
    items: page,
    nextCursor:
      hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
  }
}

function parseOptionalRange(from?: string, to?: string) {
  const parse = (value: string | undefined, field: string) => {
    if (!value) return undefined
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      throw new AppError("VALIDATION_ERROR", "Enter a valid date.", {
        fields: { [field]: "Use an ISO date-time." },
      })
    }
    return date
  }
  return { from: parse(from, "from"), to: parse(to, "to") }
}
