"use client"

/**
 * Manager order detail — accept submitted orders or cancel with a reason.
 */
import * as React from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { ReasonDialog } from "@/components/shared/reason-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { useAcceptOrder, useCancelOrder, useManagerOrder } from "../queries/live"

export function ManagerOrderDetail({ orderId }: { orderId: string }) {
  const query = useManagerOrder(orderId)
  const accept = useAcceptOrder()
  const cancel = useCancelOrder()
  const [cancelling, setCancelling] = React.useState(false)

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Order" subtitle="Order detail." />
        <p className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "Could not load the order."}
        </p>
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/manager/orders">Back to orders</Link>
        </Button>
      </div>
    )
  }

  if (!query.data) {
    return <div className="h-48 animate-pulse rounded-2xl border border-border bg-muted/30" />
  }

  const order = query.data
  const cancellable = ["submitted", "accepted", "preparing", "ready"].includes(order.status)

  return (
    <div className="space-y-5">
      <PageHeader
        title={order.publicReference}
        subtitle={
          formatMoney(order.totalMinor, order.currency) +
          " · " +
          order.channel +
          " · " +
          order.paymentStatus
        }
        actions={
          <div className="flex gap-2">
            {order.status === "submitted" && (
              <Button
                className="rounded-xl"
                disabled={accept.isPending}
                onClick={() => accept.mutate(order.id)}
              >
                Accept order
              </Button>
            )}
            {cancellable && (
              <Button
                variant="outline"
                className="rounded-xl text-destructive"
                onClick={() => setCancelling(true)}
              >
                Cancel
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="capitalize">
          {order.status}
        </Badge>
        <Badge variant="secondary" className="capitalize">
          {order.paymentStatus}
        </Badge>
        <span className="text-xs text-muted-foreground">
          Placed {order.placedAt.slice(0, 16).replace("T", " ")}
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Item</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">
                    <span className="tabular-nums">{item.quantity}×</span>{" "}
                    {item.nameSnapshot}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.station}</p>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="secondary" className="text-[10px] capitalize">
                    {item.status}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatMoney(item.lineTotalMinor, order.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 text-sm space-y-1.5">
        <Row label="Subtotal" value={formatMoney(order.subtotalMinor, order.currency)} />
        <Row label="Tax" value={formatMoney(order.taxMinor, order.currency)} />
        <Row label="Service" value={formatMoney(order.serviceChargeMinor, order.currency)} />
        {order.discountMinor > 0 && (
          <Row label="Discount" value={"−" + formatMoney(order.discountMinor, order.currency)} />
        )}
        <div className="flex justify-between border-t border-border pt-2 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(order.totalMinor, order.currency)}</span>
        </div>
      </div>

      {order.cancelReason && (
        <p className="text-xs text-destructive">Cancelled: {order.cancelReason}</p>
      )}

      {(accept.isError || cancel.isError) && (
        <p className="text-xs text-destructive">
          {((accept.error ?? cancel.error) as Error | null)?.message ??
            "Could not update the order."}
        </p>
      )}

      <ReasonDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title="Cancel this order?"
        description="Closes the order and its open items. This is audited."
        confirmLabel="Cancel order"
        pending={cancel.isPending}
        onConfirm={(reason) =>
          cancel.mutate(
            { orderId: order.id, reason },
            { onSuccess: () => setCancelling(false) },
          )
        }
      />
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
