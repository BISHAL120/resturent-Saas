"use client"

/**
 * Manager overview — live service snapshot.
 */
import Link from "next/link"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"
import { orderPipeline } from "@/lib/orders-summary"

import { useManagerFloor, useManagerLiveOrders } from "../queries/live"
import { useManagerRequests } from "../queries/service"

export function ManagerOverviewLive() {
  const orders = useManagerLiveOrders("all")
  const requests = useManagerRequests("open")
  const floor = useManagerFloor()

  const pipeline = orderPipeline(orders.data?.items ?? [])
  const occupied = (floor.data ?? []).filter((table) => table.status === "occupied").length
  const openCalls = requests.data?.items.length ?? 0
  const recent = orders.data?.items.slice(0, 6) ?? []

  return (
    <div>
      <PageHeader
        title="Service overview"
        subtitle="Live orders, floor and guest calls."
        actions={
          <Button className="rounded-xl" asChild>
            <Link href="/manager/orders">Open live orders</Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open orders" value={pipeline.total} />
        <Kpi label="Awaiting acceptance" value={pipeline.submitted} />
        <Kpi label="Open guest calls" value={openCalls} />
        <Kpi label="Occupied tables" value={occupied} />
      </div>

      <section className="mt-5 rounded-2xl border border-border bg-card overflow-hidden">
        <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
          <h2 className="text-sm font-semibold">Recent orders</h2>
          <Link href="/manager/orders" className="text-xs text-muted-foreground hover:underline">
            View all
          </Link>
        </header>
        {orders.isPending ? (
          <div className="h-24 animate-pulse bg-muted/20" />
        ) : recent.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No orders yet"
              description="Orders placed by waiters or guests appear here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <Link
                    href={"/manager/orders/" + order.id}
                    className="font-mono text-xs font-medium hover:underline"
                  >
                    {order.publicReference}
                  </Link>
                  <p className="text-[11px] capitalize text-muted-foreground">
                    {order.status} · {order.items.length} item
                    {order.items.length === 1 ? "" : "s"}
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

      {(orders.isError || requests.isError || floor.isError) && (
        <p className="mt-3 text-xs text-destructive">
          Some overview data could not be loaded. Open the related page to retry.
        </p>
      )}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
