"use client"

/**
 * Admin orders — every channel, with status filters and detail links.
 */
import * as React from "react"

import Link from "next/link"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"
import { statusTone } from "@/components/manager/live-format"
import { deliveryStatusLabel } from "@/lib/delivery"
import { fulfillmentLabel } from "@/lib/storefront"
import { minutesSince } from "@/lib/time"
import { useNow } from "@/lib/use-now"

import { useAdminOrders } from "./queries/orders"

const FILTERS = [
  { id: "all", label: "All" },
  { id: "submitted", label: "New" },
  { id: "accepted", label: "Accepted" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "served", label: "Served" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const

export function OrdersAdminLive() {
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all")
  const query = useAdminOrders(filter)
  const now = useNow(30_000)

  const orders = query.data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Orders"
        subtitle="Every channel, newest first. Refreshes every 10s."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((option) => (
          <Button
            key={option.id}
            size="sm"
            variant={filter === option.id ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setFilter(option.id)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load orders."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders in this view"
          description="Orders appear here as soon as they are placed."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Reference</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Payment</th>
                <th className="px-4 py-2.5 font-medium">Items</th>
                <th className="px-4 py-2.5 font-medium">Total</th>
                <th className="px-4 py-2.5 font-medium">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3">
                    <Link
                      href={"/admin/orders/" + order.id}
                      className="font-mono text-xs font-medium hover:underline"
                    >
                      {order.publicReference}
                    </Link>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {fulfillmentLabel(order.channel)}
                      {order.channel === "delivery"
                        ? " · " + deliveryStatusLabel(order.deliveryStatus)
                        : ""}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        "rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize " +
                        statusTone(order.status)
                      }
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {order.paymentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{order.items.length}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatMoney(order.totalMinor, order.currency)}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {now === null ? "—" : minutesSince(order.placedAt, now) + "m"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
