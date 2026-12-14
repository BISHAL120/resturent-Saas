"use client"

/**
 * Manager live orders — accept submitted orders and cancel with a reason.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deliveryStatusLabel } from "@/lib/delivery"
import { fulfillmentLabel } from "@/lib/storefront"
import { useNow } from "@/lib/use-now"

import { filterOrders, minutesSince, statusTone } from "../live-format"
import { ReasonDialog } from "@/components/shared/reason-dialog"
import {
  useAcceptOrder,
  useCancelOrder,
  useManagerLiveOrders,
  type ManagerOrder,
} from "../queries/live"

const FILTERS = [
  { id: "all", label: "All" },
  { id: "submitted", label: "New" },
  { id: "accepted", label: "Accepted" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "served", label: "Served" },
] as const

function formatMoney(minor: number, currency: string): string {
  const amount = minor / 100
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount)
  } catch {
    return currency + " " + amount.toFixed(2)
  }
}

export function OrdersLive() {
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all")
  const query = useManagerLiveOrders()
  const accept = useAcceptOrder()
  const cancel = useCancelOrder()
  const now = useNow(30_000)
  const [cancelFor, setCancelFor] = React.useState<ManagerOrder | null>(null)

  const all = query.data?.items ?? []
  const orders = filterOrders(all, filter)

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Orders" subtitle="Live service queue." />
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load orders."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Orders"
        subtitle="Live service queue. Refreshes every 10 seconds."
        actions={
          <Badge variant="outline" className="rounded-lg text-xs">
            {all.length} open
          </Badge>
        }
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

      {query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders in this view"
          description="New guest and waiter orders appear here after submission."
        />
      ) : (
        <div className="space-y-2">
          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-border bg-card px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {order.publicReference}
                  </span>
                  <span
                    className={
                      "rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize " +
                      statusTone(order.status)
                    }
                  >
                    {order.status}
                  </span>
                  {order.channel === "delivery" && (
                    <span className="rounded-md border border-primary/30 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {deliveryStatusLabel(order.deliveryStatus)}
                    </span>
                  )}
                </div>
                <p className="text-sm">
                  {order.items.length} item{order.items.length === 1 ? "" : "s"} ·{" "}
                  <span className="font-medium">
                    {formatMoney(order.totalMinor, order.currency)}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {now === null
                    ? "—"
                    : minutesSince(order.placedAt, now) + "m"}{" "}
                  ago · {fulfillmentLabel(order.channel)}
                  {order.deliveryAssigneeName
                    ? " · " + order.deliveryAssigneeName
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-2 sm:justify-end">
                {order.status === "submitted" && (
                  <Button
                    size="sm"
                    className="h-8 rounded-lg"
                    disabled={accept.isPending}
                    onClick={() => accept.mutate(order.id)}
                  >
                    Accept
                  </Button>
                )}
                {["submitted", "accepted", "preparing", "ready"].includes(order.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg"
                    disabled={cancel.isPending}
                    onClick={() => setCancelFor(order)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {(accept.isError || cancel.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((accept.error ?? cancel.error) as Error | null)?.message ??
            "Could not update the order."}
        </p>
      )}

      <ReasonDialog
        open={cancelFor !== null}
        onOpenChange={(open) => {
          if (!open) setCancelFor(null)
        }}
        title="Cancel this order?"
        description={
          cancelFor
            ? "Cancels " + cancelFor.publicReference + " and closes its open items."
            : undefined
        }
        confirmLabel="Cancel order"
        pending={cancel.isPending}
        onConfirm={(reason) => {
          if (!cancelFor) return
          cancel.mutate(
            { orderId: cancelFor.id, reason },
            { onSuccess: () => setCancelFor(null) },
          )
        }}
      />
    </div>
  )
}
