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
    <div className="admin-scope">
      <PageHeader
        title={"Welcome, " + tenantName}
        subtitle="Live view of service, sales and stock."
        className="mb-6 border-border/70 pb-5 [&_h2]:text-[26px] [&_h2]:leading-tight [&_p]:mt-1.5"
        actions={
          <Button className="h-9 rounded-md px-3.5" asChild>
            <Link href="/admin/orders">Open orders</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      <section className="mt-6 overflow-hidden rounded-lg border border-border bg-card">
        <header className="flex items-center justify-between border-b border-border/70 bg-transparent px-5 py-3.5">
          <h2 className="text-[14px] font-medium">Recent orders</h2>
          <Link
            href="/admin/orders"
            className="text-[12px] font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            View all
          </Link>
        </header>
        {orders.isPending ? (
          <div className="h-28 animate-pulse bg-muted/20" />
        ) : (orders.data?.items.length ?? 0) === 0 ? (
          <p className="px-5 py-10 text-[13px] text-muted-foreground">
            No orders yet. They appear here once guests or waiters submit them.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {orders.data?.items.slice(0, 6).map((order) => (
              <li
                key={order.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <Link
                    href={"/admin/orders/" + order.id}
                    className="font-mono text-[12px] font-medium underline-offset-4 hover:underline"
                  >
                    {order.publicReference}
                  </Link>
                  <p className="text-[11px] capitalize text-muted-foreground">
                    {order.status} · {order.paymentStatus}
                  </p>
                </div>
                <span className="text-[13px] font-medium tabular-nums">
                  {formatMoney(order.totalMinor, order.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {(orders.isError || requests.isError || ingredients.isError || summary.isError) && (
        <p className="mt-4 text-[12px] text-destructive">
          Some overview data could not be loaded. Open the related page to retry.
        </p>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/80 bg-card px-5 py-4">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-tight tabular-nums">
        {value}
      </p>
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
      className="rounded-lg border border-border/80 bg-card px-5 py-4 transition-colors hover:border-primary/50 hover:bg-muted/40"
    >
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className="mt-2 text-[22px] font-semibold leading-none tracking-tight tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </Link>
  )
}
