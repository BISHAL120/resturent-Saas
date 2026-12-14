"use client"

/**
 * Admin order detail — items, totals, timeline and cancellation.
 */
import * as React from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deliveryStatusLabel, formatDeliveryAddress } from "@/lib/delivery"
import { formatMoney } from "@/lib/format"
import { fulfillmentLabel } from "@/lib/storefront"

import { ReasonDialog } from "@/components/shared/reason-dialog"
import { useAdminOrder, useCancelAdminOrder } from "./queries/orders"

export function OrderDetailLive({ orderId }: { orderId: string }) {
  const query = useAdminOrder(orderId)
  const cancel = useCancelAdminOrder(orderId)
  const [cancelling, setCancelling] = React.useState(false)

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Order" subtitle="Order detail." />
        <p className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "Could not load the order."}
        </p>
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/admin/orders">Back to orders</Link>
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
          fulfillmentLabel(order.channel) +
          " · " +
          order.paymentStatus
        }
        actions={
          cancellable ? (
            <Button
              variant="outline"
              className="rounded-xl text-destructive"
              onClick={() => setCancelling(true)}
            >
              Cancel order
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="capitalize">
          {order.status}
        </Badge>
        <Badge variant="secondary" className="capitalize">
          {order.paymentStatus}
        </Badge>
        <Badge variant="outline">{fulfillmentLabel(order.channel)}</Badge>
        {order.channel === "delivery" && (
          <Badge variant="secondary" className="capitalize">
            {deliveryStatusLabel(order.deliveryStatus)}
          </Badge>
        )}
        <span className="text-xs text-muted-foreground">
          Placed {order.placedAt.slice(0, 16).replace("T", " ")}
        </span>
      </div>

      {order.note && (
        <p className="rounded-xl bg-muted/40 px-3 py-2 text-sm">{order.note}</p>
      )}

      {order.channel === "delivery" && (
        <div className="rounded-2xl border border-border bg-card p-4 text-sm space-y-1.5">
          <h2 className="font-semibold">Delivery</h2>
          {formatDeliveryAddress(order.deliveryAddress) && (
            <p>{formatDeliveryAddress(order.deliveryAddress)}</p>
          )}
          {order.deliveryInstructions && (
            <p className="text-xs text-muted-foreground">
              Instructions: {order.deliveryInstructions}
            </p>
          )}
          {order.deliveryAssigneeName && (
            <p className="text-xs text-muted-foreground">
              Courier: {order.deliveryAssigneeName}
            </p>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Item</th>
              <th className="px-4 py-2.5 font-medium">Station</th>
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
                  {item.notes && (
                    <p className="text-xs text-muted-foreground">{item.notes}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{item.station}</td>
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
        <Row label="Tip" value={formatMoney(order.tipMinor, order.currency)} />
        {order.channel === "delivery" && (
          <Row
            label="Delivery fee"
            value={formatMoney(order.deliveryFeeMinor, order.currency)}
          />
        )}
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

      {cancel.isError && (
        <p className="text-xs text-destructive">
          {cancel.error instanceof Error ? cancel.error.message : "Could not cancel the order."}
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
          cancel.mutate(reason, { onSuccess: () => setCancelling(false) })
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
