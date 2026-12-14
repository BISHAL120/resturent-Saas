import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  branchItemTotals,
  branchOrderGroups,
  branchPayments,
  dailySales,
  listAuditLogs,
  listBranches,
  menuNames,
  menuSales,
  orderTotals,
  paymentTotals,
} from "./reporting.repository"

const MAX_RANGE_DAYS = 366

export type Range = { from: Date; to: Date }

function buildRange(
  from: string | undefined,
  to: string | undefined,
  defaultDays: number,
  now: Date,
): Range {
  const end = to ? new Date(to) : now
  const start = from
    ? new Date(from)
    : new Date(end.getTime() - defaultDays * 24 * 3600_000)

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

export function parseRange(
  from?: string,
  to?: string,
  now = new Date(),
): Range {
  return buildRange(from, to, 1, now)
}

export function parseRangeDays(
  from: string | undefined,
  to: string | undefined,
  defaultDays: number,
  now = new Date(),
): Range {
  return buildRange(from, to, defaultDays, now)
}

export async function financeSummary(
  ctx: ApiContext,
  range: Range,
): Promise<{
  from: Date
  to: Date
  orders: {
    count: number
    grossMinor: number
    taxMinor: number
    tipMinor: number
    discountMinor: number
  }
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
  const methods = new Map<
    string,
    { method: string; count: number; totalMinor: number }
  >()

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
      methods: [...methods.values()].sort(
        (a, b) => b.totalMinor - a.totalMinor,
      ),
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
      name: row.menuItemId
        ? (byId.get(row.menuItemId) ?? "(deleted item)")
        : "(deleted item)",
      quantity: Number(row._sum.quantity ?? 0),
      revenueMinor: Number(row._sum.lineTotalMinor ?? 0),
    })),
  }
}

export type BranchChannelMix = {
  dine_in: number
  takeaway: number
  delivery: number
}

export type BranchMetrics = {
  orders: number
  cancelled: number
  grossMinor: number
  discountMinor: number
  netMinor: number
  avgTicketMinor: number
  channels: BranchChannelMix
}

export type BranchDelta = {
  ordersPct: number | null
  grossPct: number | null
  netPct: number | null
  avgTicketPct: number | null
  cancelledPct: number | null
}

export type BranchTopItem = {
  menuItemId: string | null
  name: string
  quantity: number
  revenueMinor: number
}

export type BranchPaymentMix = {
  capturedMinor: number
  refundedMinor: number
  methods: Array<{ method: string; count: number; totalMinor: number }>
}

export type BranchComparisonRow = BranchMetrics & {
  branchId: string
  name: string
  currency: string
  delta: BranchDelta
  topItems: BranchTopItem[]
  payments: BranchPaymentMix
}

export type BranchCurrencyTotals = BranchMetrics & {
  currency: string
  delta: BranchDelta
}

export type BranchComparison = {
  from: Date
  to: Date
  previousFrom: Date
  previousTo: Date
  mixedCurrency: boolean
  currencies: string[]
  branches: BranchComparisonRow[]
  /** Present only when every branch uses the same currency. */
  totals: BranchCurrencyTotals | null
  /** Always present: one aggregate per currency so mixed tenants stay readable. */
  currencyTotals: BranchCurrencyTotals[]
}

type MetricsAccumulator = {
  orders: number
  cancelled: number
  grossMinor: number
  discountMinor: number
  channels: BranchChannelMix
}

function emptyAccumulator(): MetricsAccumulator {
  return {
    orders: 0,
    cancelled: 0,
    grossMinor: 0,
    discountMinor: 0,
    channels: { dine_in: 0, takeaway: 0, delivery: 0 },
  }
}

function accumulateGroups(
  acc: MetricsAccumulator,
  rows: Awaited<ReturnType<typeof branchOrderGroups>>,
) {
  for (const row of rows) {
    const count = row._count._all
    if (row.status === "cancelled") {
      acc.cancelled += count
      continue
    }
    acc.orders += count
    acc.grossMinor += row._sum.subtotalMinor ?? 0
    acc.discountMinor += row._sum.discountMinor ?? 0
    if (
      row.channel === "dine_in" ||
      row.channel === "takeaway" ||
      row.channel === "delivery"
    ) {
      acc.channels[row.channel] += count
    }
  }
}

function mergeMetrics(acc: MetricsAccumulator, metrics: BranchMetrics) {
  acc.orders += metrics.orders
  acc.cancelled += metrics.cancelled
  acc.grossMinor += metrics.grossMinor
  acc.discountMinor += metrics.discountMinor
  acc.channels.dine_in += metrics.channels.dine_in
  acc.channels.takeaway += metrics.channels.takeaway
  acc.channels.delivery += metrics.channels.delivery
}

function toMetrics(acc: MetricsAccumulator): BranchMetrics {
  const netMinor = acc.grossMinor - acc.discountMinor
  return {
    orders: acc.orders,
    cancelled: acc.cancelled,
    grossMinor: acc.grossMinor,
    discountMinor: acc.discountMinor,
    netMinor,
    avgTicketMinor: acc.orders > 0 ? Math.round(netMinor / acc.orders) : 0,
    channels: { ...acc.channels },
  }
}

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

function deltaOf(current: BranchMetrics, previous: BranchMetrics): BranchDelta {
  return {
    ordersPct: percentChange(current.orders, previous.orders),
    grossPct: percentChange(current.grossMinor, previous.grossMinor),
    netPct: percentChange(current.netMinor, previous.netMinor),
    avgTicketPct: percentChange(
      current.avgTicketMinor,
      previous.avgTicketMinor,
    ),
    cancelledPct: percentChange(current.cancelled, previous.cancelled),
  }
}

function indexGroupsByBranch(
  rows: Awaited<ReturnType<typeof branchOrderGroups>>,
) {
  const byBranch = new Map<
    string,
    Awaited<ReturnType<typeof branchOrderGroups>>
  >()
  for (const row of rows) {
    const list = byBranch.get(row.branchId) ?? []
    list.push(row)
    byBranch.set(row.branchId, list)
  }
  return byBranch
}

/**
 * Per-branch sales comparison.
 *
 * Recognised orders mirror the rest of reporting: every status except
 * `cancelled`. Gross sales are item subtotals before discount; net sales are
 * gross minus order discounts. Average ticket is net / recognised orders.
 * The delta compares against the immediately preceding window of equal length.
 */
export async function branchComparison(
  ctx: ApiContext,
  range: Range,
): Promise<BranchComparison> {
  const span = range.to.getTime() - range.from.getTime()
  const previousTo = range.from
  const previousFrom = new Date(range.from.getTime() - span)

  const [branches, currentGroups, previousGroups, itemRows, paymentRows] =
    await Promise.all([
      listBranches(ctx.tenant.id),
      branchOrderGroups(ctx.tenant.id, range.from, range.to),
      branchOrderGroups(ctx.tenant.id, previousFrom, previousTo),
      branchItemTotals(ctx.tenant.id, range.from, range.to),
      branchPayments(ctx.tenant.id, range.from, range.to),
    ])

  const currentByBranch = indexGroupsByBranch(currentGroups)
  const previousByBranch = indexGroupsByBranch(previousGroups)

  const itemsByBranch = new Map<string, BranchTopItem[]>()
  for (const row of itemRows) {
    const list = itemsByBranch.get(row.branchId) ?? []
    list.push({
      menuItemId: row.menuItemId,
      name: row.name,
      quantity: Number(row.quantity),
      revenueMinor: Number(row.revenueMinor),
    })
    itemsByBranch.set(row.branchId, list)
  }

  const paymentsByBranch = new Map<
    string,
    BranchPaymentMix & {
      buckets: Map<
        string,
        { method: string; count: number; totalMinor: number }
      >
    }
  >()
  for (const row of paymentRows) {
    const entry = paymentsByBranch.get(row.branchId) ?? {
      capturedMinor: 0,
      refundedMinor: 0,
      methods: [],
      buckets: new Map<
        string,
        { method: string; count: number; totalMinor: number }
      >(),
    }
    const amount = Number(row.totalMinor)
    if (row.type === "payment") {
      entry.capturedMinor += amount
      const bucket = entry.buckets.get(row.method) ?? {
        method: row.method,
        count: 0,
        totalMinor: 0,
      }
      bucket.count += Number(row.count)
      bucket.totalMinor += amount
      entry.buckets.set(row.method, bucket)
    } else {
      entry.refundedMinor += amount
    }
    paymentsByBranch.set(row.branchId, entry)
  }

  const previousMetricsByBranch = new Map<string, BranchMetrics>()

  const rows: BranchComparisonRow[] = branches.map((branch) => {
    const current = emptyAccumulator()
    accumulateGroups(current, currentByBranch.get(branch.id) ?? [])
    const previous = emptyAccumulator()
    accumulateGroups(previous, previousByBranch.get(branch.id) ?? [])

    const metrics = toMetrics(current)
    const previousMetrics = toMetrics(previous)
    previousMetricsByBranch.set(branch.id, previousMetrics)
    const payment = paymentsByBranch.get(branch.id)
    const topItems = [...(itemsByBranch.get(branch.id) ?? [])]
      .sort(
        (a, b) => b.revenueMinor - a.revenueMinor || b.quantity - a.quantity,
      )
      .slice(0, 5)

    return {
      branchId: branch.id,
      name: branch.name,
      currency: branch.currency,
      ...metrics,
      delta: deltaOf(metrics, previousMetrics),
      topItems,
      payments: {
        capturedMinor: payment?.capturedMinor ?? 0,
        refundedMinor: payment?.refundedMinor ?? 0,
        methods: [...(payment?.buckets.values() ?? [])].sort(
          (a, b) => b.totalMinor - a.totalMinor,
        ),
      },
    }
  })

  const currencies = [...new Set(rows.map((row) => row.currency))].sort()

  const currencyTotals: BranchCurrencyTotals[] = currencies.map((currency) => {
    const matching = rows.filter((row) => row.currency === currency)
    const current = emptyAccumulator()
    const previous = emptyAccumulator()
    for (const row of matching) {
      mergeMetrics(current, row)
      const prior = previousMetricsByBranch.get(row.branchId)
      if (prior) mergeMetrics(previous, prior)
    }
    const metrics = toMetrics(current)
    return {
      currency,
      ...metrics,
      delta: deltaOf(metrics, toMetrics(previous)),
    }
  })

  return {
    from: range.from,
    to: range.to,
    previousFrom,
    previousTo,
    mixedCurrency: currencies.length > 1,
    currencies,
    branches: rows,
    totals: currencyTotals.length === 1 ? currencyTotals[0]! : null,
    currencyTotals,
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
    {
      action: filters.action,
      entityType: filters.entityType,
      actorId: filters.actorId,
    },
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
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null,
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
