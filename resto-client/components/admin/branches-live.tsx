"use client"

/**
 * Admin branch comparison — sales metrics per branch with previous-period
 * deltas, channel mix, top items and payment mix.
 */
import * as React from "react"

import { ChartCard } from "@/components/dashboard/chart-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"

import { deltaClass, deltaTone, formatDeltaPct } from "./branch-format"
import { rangeFor, type RangePreset } from "./report-range"
import {
  useBranchComparison,
  type BranchChannelMix,
  type BranchComparisonRow,
} from "./queries/branch"

const PRESETS: Array<{ id: RangePreset; label: string }> = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
]

export function BranchesLive() {
  const [preset, setPreset] = React.useState<RangePreset>("30d")
  const [range, setRange] = React.useState<{ from: string; to: string } | null>(
    null
  )

  React.useEffect(() => {
    setRange(rangeFor("30d"))
  }, [])

  const report = useBranchComparison(range)

  function choosePreset(next: RangePreset) {
    setPreset(next)
    setRange(rangeFor(next))
  }

  const data = report.data
  const loading = range === null || report.isPending
  const error = report.error

  return (
    <div>
      <PageHeader
        title="Branches"
        subtitle="Compare sales, channels and tickets across your branches."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {range && (
              <span className="mr-1 text-xs text-muted-foreground tabular-nums">
                {range.from.slice(0, 10)} → {range.to.slice(0, 10)}
              </span>
            )}
            {PRESETS.map((option) => (
              <Button
                key={option.id}
                size="sm"
                variant={preset === option.id ? "default" : "outline"}
                className="h-8 rounded-lg text-xs"
                onClick={() => choosePreset(option.id)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        }
      />

      {error ? (
        <div className="space-y-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
          <p className="text-sm text-destructive">
            {error instanceof Error
              ? error.message
              : "Could not load the branch comparison."}
          </p>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => void report.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : loading ? (
        <BranchSkeleton />
      ) : !data || data.branches.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card">
          <EmptyState
            title="No branches yet"
            description="Add a branch to see its sales comparison here."
          />
        </div>
      ) : (
        <div className="space-y-5">
          {data.totals ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi
                label="Gross sales"
                value={formatMoney(
                  data.totals.grossMinor,
                  data.totals.currency
                )}
                delta={data.totals.delta.grossPct}
              />
              <Kpi
                label="Net sales"
                value={formatMoney(data.totals.netMinor, data.totals.currency)}
                delta={data.totals.delta.netPct}
              />
              <Kpi
                label="Orders"
                value={data.totals.orders.toLocaleString()}
                delta={data.totals.delta.ordersPct}
              />
              <Kpi
                label="Average ticket"
                value={formatMoney(
                  data.totals.avgTicketMinor,
                  data.totals.currency
                )}
                delta={data.totals.delta.avgTicketPct}
              />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.currencyTotals.map((totals) => (
                <div
                  key={totals.currency}
                  className="rounded-2xl border border-border bg-card px-4 py-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
                      {totals.currency} totals
                    </p>
                    <DeltaChip delta={totals.delta.netPct} />
                  </div>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {formatMoney(totals.netMinor, totals.currency)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Net sales · {totals.orders.toLocaleString()} orders
                  </p>
                </div>
              ))}
            </div>
          )}

          {data.mixedCurrency && (
            <p className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Branches use different currencies, so totals are shown per
              currency instead of summed.
            </p>
          )}

          <ChartCard
            kind="bar"
            title="Gross sales by branch"
            subtitle={
              data.mixedCurrency
                ? "Nominal amounts in each branch's currency"
                : "Gross item sales before discounts"
            }
            data={data.branches.map((row) => ({
              label: row.name,
              value: row.grossMinor,
            }))}
            height={220}
          />

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Branch comparison</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Branch</th>
                    <th className="px-3 py-2 font-medium">Orders</th>
                    <th className="px-3 py-2 font-medium">Gross</th>
                    <th className="px-3 py-2 font-medium">Discounts</th>
                    <th className="px-3 py-2 font-medium">Net</th>
                    <th className="px-3 py-2 font-medium">Avg ticket</th>
                    <th className="px-3 py-2 font-medium">Cancelled</th>
                    <th className="py-2 pl-3 font-medium">Channels</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.branches.map((row) => (
                    <tr key={row.branchId}>
                      <td className="py-3 pr-3">
                        <div className="font-medium">{row.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {row.currency}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={row.orders.toLocaleString()}
                          delta={row.delta.ordersPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(row.grossMinor, row.currency)}
                          delta={row.delta.grossPct}
                        />
                      </td>
                      <td className="px-3 py-3 text-muted-foreground tabular-nums">
                        {formatMoney(row.discountMinor, row.currency)}
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(row.netMinor, row.currency)}
                          delta={row.delta.netPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(row.avgTicketMinor, row.currency)}
                          delta={row.delta.avgTicketPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={row.cancelled.toLocaleString()}
                          delta={row.delta.cancelledPct}
                        />
                      </td>
                      <td className="py-3 pl-3 text-xs text-muted-foreground">
                        {formatChannels(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {data.totals && (
                  <tfoot>
                    <tr className="border-t border-border font-medium">
                      <td className="py-3 pr-3">
                        All branches
                        <div className="text-[11px] font-normal text-muted-foreground">
                          {data.totals.currency}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={data.totals.orders.toLocaleString()}
                          delta={data.totals.delta.ordersPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(
                            data.totals.grossMinor,
                            data.totals.currency
                          )}
                          delta={data.totals.delta.grossPct}
                        />
                      </td>
                      <td className="px-3 py-3 text-muted-foreground tabular-nums">
                        {formatMoney(
                          data.totals.discountMinor,
                          data.totals.currency
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(
                            data.totals.netMinor,
                            data.totals.currency
                          )}
                          delta={data.totals.delta.netPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={formatMoney(
                            data.totals.avgTicketMinor,
                            data.totals.currency
                          )}
                          delta={data.totals.delta.avgTicketPct}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Metric
                          value={data.totals.cancelled.toLocaleString()}
                          delta={data.totals.delta.cancelledPct}
                        />
                      </td>
                      <td className="py-3 pl-3 text-xs text-muted-foreground">
                        {formatChannels(data.totals)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            {data.branches.map((row) => (
              <BranchDetail key={row.branchId} row={row} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function BranchDetail({ row }: { row: BranchComparisonRow }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{row.name}</h3>
          <p className="text-[11px] text-muted-foreground">
            {formatChannels(row)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
            Payments
          </p>
          <p className="text-sm font-medium tabular-nums">
            {formatMoney(row.payments.capturedMinor, row.currency)}
          </p>
          {row.payments.refundedMinor > 0 && (
            <p className="text-[11px] text-muted-foreground">
              −{formatMoney(row.payments.refundedMinor, row.currency)} refunded
            </p>
          )}
        </div>
      </div>

      <div>
        <h4 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Top items
        </h4>
        {row.topItems.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">
            No recognised item sales in this range.
          </p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {row.topItems.map((item, index) => (
              <li
                key={(item.menuItemId ?? "deleted") + "-" + item.name}
                className="flex items-center gap-3 py-1.5"
              >
                <span className="w-4 text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {item.quantity}×
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(item.revenueMinor, row.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {row.payments.methods.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Payment mix
          </h4>
          <ul className="flex flex-wrap gap-1.5 text-xs">
            {row.payments.methods.map((method) => (
              <li
                key={method.method}
                className="rounded-full bg-muted px-2 py-0.5 capitalize"
              >
                {method.method} · {method.count} ·{" "}
                {formatMoney(method.totalMinor, row.currency)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function formatChannels(row: { channels: BranchChannelMix }): string {
  const { dine_in, takeaway, delivery } = row.channels
  return [
    "Dine-in " + dine_in,
    "Takeaway " + takeaway,
    "Delivery " + delivery,
  ].join(" · ")
}

function Metric({ value, delta }: { value: string; delta: number | null }) {
  return (
    <span className="inline-flex flex-col gap-1 tabular-nums">
      <span>{value}</span>
      <DeltaChip delta={delta} />
    </span>
  )
}

function DeltaChip({ delta }: { delta: number | null }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums",
        deltaClass(deltaTone(delta))
      )}
    >
      {formatDeltaPct(delta)}
    </span>
  )
}

function Kpi({
  label,
  value,
  delta,
}: {
  label: string
  value: string
  delta: number | null
}) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      <div className="mt-1">
        <DeltaChip delta={delta} />
      </div>
    </div>
  )
}

function BranchSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-border bg-muted/30" />
      <div className="space-y-2 rounded-2xl border border-border bg-card p-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-xl bg-muted/40" />
        ))}
      </div>
    </div>
  )
}
