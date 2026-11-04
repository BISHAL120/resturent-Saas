"use client"

/**
 * Admin overview — live KPIs and quick actions.
 */
import * as React from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { rangeFor } from "./report-range"
import { averageOrderMinor, orderPipeline } from "./overview-format"
import { useAdminIngredients } from "./queries/inventory"
import { useAdminOrders } from "./queries/orders"
import { useAdminServiceRequests } from "./queries/service"
import { useFinanceSummary } from "./queries/live"

export function OverviewLive({ tenantName }: { tenantName: string }) {
  const [range, setRange] = React.useState<{ from: string; to: string } | null>(null)

  React.useEffect(() => {
    setRange(rangeFor("7d"))
  }, [])

  const orders = useAdminOrders("all")
  const requests = useAdminServiceRequests("open")
  const ingredients = useAdminIngredients()
  const summary = useFinanceSummary(range)

  const pipeline = orderPipeline(orders.data?.items ?? [])
  const lowStock = (ingredients.data ?? []).filter((item) => item.lowStock).length
  const openCalls = requests.data?.items.length ?? 0
  const gross = summary.data?.orders.grossMinor ?? 0
  const orderCount = summary.data?.orders.count ?? 0

  return (
    <div>
      <PageHeader
        title={"Welcome, " + tenantName}
        subtitle="Live view of service, sales and stock."
        actions={
          <Button className="rounded-xl" asChild>
            <Link href="/admin/orders">Open orders</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Gross (7 days)"
          value={summary.isPending ? "—" : formatMoney(gross)}
        />
        <Kpi
          label="Orders (7 days)"
          value={summary.isPending ? "—" : orderCount.toLocaleString()}
        />
        <Kpi
          label="Average order"
          value={summary.isPending ? "—" : formatMoney(averageOrderMinor(gross, orderCount))}
        />
        <Kpi label="Open orders" value={pipeline.total.toLocaleString()} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Action
          href="/admin/orders"
          label="New orders"
          value={pipeline.submitted}
          hint="Waiting for acceptance"
        />
        <Action
          href="/admin/service-requests"
          label="Guest calls"
          value={openCalls}
          hint="Open service requests"
        />
        <Action
          href="/admin/inventory"
          label="Low stock"
          value={lowStock}
          hint="At or below reorder level"
        />
      </div>

      <section className="mt-5 rounded-2xl border border-border bg-card overflow-hidden">
        <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
          <h2 className="text-sm font-semibold">Recent orders</h2>
          <Link href="/admin/orders" className="text-xs text-muted-foreground hover:underline">
            View all
          </Link>
        </header>
        {orders.isPending ? (
          <div className="h-24 animate-pulse bg-muted/20" />
        ) : (orders.data?.items.length ?? 0) === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            No orders yet. They appear here once guests or waiters submit them.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {orders.data?.items.slice(0, 6).map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <Link
                    href={"/admin/orders/" + order.id}
                    className="font-mono text-xs font-medium hover:underline"
                  >
                    {order.publicReference}
                  </Link>
                  <p className="text-[11px] capitalize text-muted-foreground">
                    {order.status} · {order.paymentStatus}
                  </p>
                </div>
                <span className="text-sm tabular-nums">
                  {formatMoney(order.totalMinor, order.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(orders.isError || requests.isError || ingredients.isError || summary.isError) && (
        <p className="mt-3 text-xs text-destructive">
          Some overview data could not be loaded. Open the related page to retry.
        </p>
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

function Action({
  href,
  label,
  value,
  hint,
}: {
  href: string
  label: string
  value: number
  hint: string
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-border bg-card px-4 py-3 hover:border-primary/40"
    >
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </Link>
  )
}
