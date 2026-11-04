"use client"

/**
 * Admin finance — sales, payment mix and refunds for a selected range.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { rangeFor, type RangePreset } from "./report-range"
import { useFinanceSummary } from "./queries/live"

const PRESETS: Array<{ id: RangePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
]

export function FinanceLive() {
  const [preset, setPreset] = React.useState<RangePreset>("today")
  const [range, setRange] = React.useState<{ from: string; to: string } | null>(null)

  React.useEffect(() => {
    setRange(rangeFor("today"))
  }, [])

  const summary = useFinanceSummary(range)
  const data = summary.data

  return (
    <div>
      <PageHeader
        title="Finance"
        subtitle="Sales, tax, tips, refunds and payment method mix."
        actions={
          <div className="flex gap-1.5">
            {PRESETS.map((option) => (
              <Button
                key={option.id}
                size="sm"
                variant={preset === option.id ? "default" : "outline"}
                className="h-8 rounded-lg text-xs"
                onClick={() => {
                  setPreset(option.id)
                  setRange(rangeFor(option.id))
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>
        }
      />

      {summary.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {summary.error instanceof Error ? summary.error.message : "Could not load finance."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void summary.refetch()}>
            Retry
          </Button>
        </div>
      ) : summary.isPending || !data ? (
        <div className="grid gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Gross sales" value={formatMoney(data.orders.grossMinor)} />
            <Kpi label="Net collected" value={formatMoney(data.payments.netMinor)} />
            <Kpi label="Tax" value={formatMoney(data.orders.taxMinor)} />
            <Kpi label="Tips" value={formatMoney(data.orders.tipMinor)} />
          </div>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Payment mix</h2>
            {data.payments.methods.length === 0 ? (
              <p className="text-xs text-muted-foreground">No payments in this range.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {data.payments.methods.map((method) => (
                  <li
                    key={method.method}
                    className="flex items-center justify-between py-2"
                  >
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
              {data.orders.count} order{data.orders.count === 1 ? "" : "s"} ·{" "}
              {formatMoney(data.payments.refundedMinor)} refunded ·{" "}
              {formatMoney(data.orders.discountMinor)} discounted
            </p>
          </section>

          <p className="text-xs text-muted-foreground">
            Range: {data.from.slice(0, 10)} → {data.to.slice(0, 10)}
          </p>
        </div>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
