/**
 * Admin CSV exports. Each export honours the same range filters as the
 * dashboard/report screens and is scoped to the requesting tenant.
 */
import { prisma } from "@/lib/prisma"
import { stamp, toCsv, type CsvColumn } from "@/lib/platform/csv"
import type { ApiContext } from "@/lib/platform/auth"

import { parseRange, salesReport, type Range } from "@/modules/reporting"

const EXPORT_LIMIT = 5000

export type CsvExport = { filename: string; content: string }

type OrderRow = {
  publicReference: string
  placedAt: Date
  status: string
  channel: string
  guestName: string | null
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
  totalMinor: number
  currency: string
  tableSession: { table: { label: string } } | null
}

const ORDER_COLUMNS: CsvColumn<OrderRow>[] = [
  { header: "reference", value: (row) => row.publicReference },
  { header: "placed_at", value: (row) => row.placedAt.toISOString() },
  { header: "status", value: (row) => row.status },
  { header: "channel", value: (row) => row.channel },
  { header: "table", value: (row) => row.tableSession?.table.label ?? "" },
  { header: "guest_name", value: (row) => row.guestName ?? "" },
  { header: "subtotal_minor", value: (row) => row.subtotalMinor },
  { header: "tax_minor", value: (row) => row.taxMinor },
  { header: "service_charge_minor", value: (row) => row.serviceChargeMinor },
  { header: "tip_minor", value: (row) => row.tipMinor },
  { header: "discount_minor", value: (row) => row.discountMinor },
  { header: "total_minor", value: (row) => row.totalMinor },
  { header: "currency", value: (row) => row.currency },
]

export async function exportOrders(
  ctx: ApiContext,
  range: Range,
): Promise<CsvExport> {
  const rows = await prisma.order.findMany({
    where: {
      organizationId: ctx.tenant.id,
      placedAt: { gte: range.from, lt: range.to },
    },
    orderBy: [{ placedAt: "asc" }, { id: "asc" }],
    take: EXPORT_LIMIT,
    select: {
      publicReference: true,
      placedAt: true,
      status: true,
      channel: true,
      guestName: true,
      subtotalMinor: true,
      taxMinor: true,
      serviceChargeMinor: true,
      tipMinor: true,
      discountMinor: true,
      totalMinor: true,
      currency: true,
      tableSession: { select: { table: { select: { label: true } } } },
    },
  })

  return {
    filename: "orders-" + stamp(range.from) + ".csv",
    content: toCsv(rows, ORDER_COLUMNS),
  }
}

export async function exportSales(
  ctx: ApiContext,
  range: Range,
): Promise<CsvExport> {
  const report = await salesReport(ctx, range)
  const content = toCsv(report.days, [
    { header: "date", value: (row) => row.date },
    { header: "orders", value: (row) => row.orders },
    { header: "gross_minor", value: (row) => row.grossMinor },
  ])
  return {
    filename: "sales-" + stamp(range.from) + ".csv",
    content,
  }
}

type CustomerRow = {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  visitCount: number
  totalSpentMinor: number
  marketingOptIn: boolean
  lastVisitAt: Date | null
  createdAt: Date
}

export async function exportCustomers(ctx: ApiContext): Promise<CsvExport> {
  const rows = await prisma.customer.findMany({
    where: { organizationId: ctx.tenant.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: EXPORT_LIMIT,
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      visitCount: true,
      totalSpentMinor: true,
      marketingOptIn: true,
      lastVisitAt: true,
      createdAt: true,
    },
  })

  const content = toCsv<CustomerRow>(rows, [
    { header: "customer_id", value: (row) => row.id },
    { header: "name", value: (row) => row.name ?? "" },
    { header: "phone", value: (row) => row.phone ?? "" },
    { header: "email", value: (row) => row.email ?? "" },
    { header: "visits", value: (row) => row.visitCount },
    { header: "total_spent_minor", value: (row) => row.totalSpentMinor },
    {
      header: "marketing_opt_in",
      value: (row) => (row.marketingOptIn ? "true" : "false"),
    },
    {
      header: "last_visit_at",
      value: (row) => row.lastVisitAt?.toISOString() ?? "",
    },
    { header: "created_at", value: (row) => row.createdAt.toISOString() },
  ])

  return {
    filename: "customers-" + stamp(new Date()) + ".csv",
    content,
  }
}

export function rangeFromQuery(from?: string, to?: string): Range {
  return parseRange(from, to)
}
