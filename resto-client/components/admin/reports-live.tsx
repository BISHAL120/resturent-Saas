"use client"

/**
 * Admin reports — finance summary, daily sales and menu performance.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { rangeFor, rangeQuery, type RangePreset } from "./report-range"
import { ExportButton } from "./export-button"
import {
  useFinanceSummary,
  useMenuReport,
  useSalesReport,
} from "./queries/live"

const PRESETS: Array<{ id: RangePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
]

export function ReportsLive() {
  const [preset, setPreset] = React.useState<RangePreset>("7d")
  const [range, setRange] = React.useState<{ from: string; to: string } | null>(
    null,
  )

  React.useEffect(() => {
    setRange(rangeFor("7d"))
  }, [])

  const summary = useFinanceSummary(range)
  const sales = useSalesReport(range)
  const menu = useMenuReport(range)

  function choosePreset(next: RangePreset) {
    setPreset(next)
    setRange(rangeFor(next))
  }

  const loading =
    range === null ||
    summary.isPending ||
    sales.isPending ||
    menu.isPending
  const error = summary.error ?? sales.error ?? menu.error

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Server-computed sales, payment mix and menu performance."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {range && (
              <>
                <ExportButton
                  path={"/api/v1/admin/exports/orders" + rangeQuery(range)}
                  filename="orders.csv"
                  label="Export orders"
                />
                <ExportButton
                  path={"/api/v1/admin/exports/sales" + rangeQuery(range)}
                  filename="sales.csv"
                  label="Export sales"
                />
              </>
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
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load reports."}
          </p>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              void summary.refetch()
              void sales.refetch()
              void menu.refetch()
            }}
          >
            Retry
          </Button>
        </div>
      ) : loading ? (
        <div className="grid gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Gross sales" value={formatMoney(summary.data?.orders.grossMinor ?? 0)} />
            <Kpi label="Net collected" value={formatMoney(summary.data?.payments.netMinor ?? 0)} />
            <Kpi
              label="Orders"
              value={(summary.data?.orders.count ?? 0).toLocaleString()}
            />
            <Kpi
              label="Average order"
              value={formatMoney(
                (summary.data?.orders.count ?? 0) === 0
                  ? 0
                  : Math.round(
                      (summary.data?.orders.grossMinor ?? 0) /
                        (summary.data?.orders.count ?? 1),
                    ),
              )}
            />
          </div>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Payment mix</h2>
            {(summary.data?.payments.methods.length ?? 0) === 0 ? (
              <p className="text-xs text-muted-foreground">No payments in this range.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {summary.data?.payments.methods.map((method) => (
                  <li key={method.method} className="flex items-center justify-between py-2">
                    <span className="capitalize">{method.method}</span>
                    <span className="text-muted-foreground">
                      {method.count} payment{method.count === 1 ? "" : "s"}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(method.totalMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Refunded {formatMoney(summary.data?.payments.refundedMinor ?? 0)} · Tax{" "}
              {formatMoney(summary.data?.orders.taxMinor ?? 0)} · Tips{" "}
              {formatMoney(summary.data?.orders.tipMinor ?? 0)}
            </p>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Daily sales</h2>
              {(sales.data?.days.length ?? 0) === 0 ? (
                <EmptyState
                  title="No sales in this range"
                  description="Orders appear here once they are placed."
                />
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="py-2 font-medium">Date</th>
                      <th className="py-2 font-medium">Orders</th>
                      <th className="py-2 text-right font-medium">Gross</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[...(sales.data?.days ?? [])].reverse().map((day) => (
                      <tr key={day.date}>
                        <td className="py-2 tabular-nums">{day.date}</td>
                        <td className="py-2 tabular-nums">{day.orders}</td>
                        <td className="py-2 text-right tabular-nums">
                          {formatMoney(day.grossMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Top menu items</h2>
              {(menu.data?.items.length ?? 0) === 0 ? (
                <EmptyState
                  title="No menu sales"
                  description="Item performance appears once orders include items."
                />
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {menu.data?.items.slice(0, 10).map((item) => (
                    <li
                      key={(item.menuItemId ?? "deleted") + item.name}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                      <Badge variant="secondary" className="text-[10px]">
                        {item.quantity}×
                      </Badge>
                      <span className="font-medium tabular-nums">
                        {formatMoney(item.revenueMinor)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
