"use client"

import * as React from "react"
import Link from "next/link"
import { format } from "date-fns"
import { ArrowLeft, CalendarClock, Check, Star } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { STORE_CARD } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import {
  etaLabelFor,
  isOrderActive,
  ORDER_STAGES,
  queueAheadAt,
  stageAt,
  stageHint,
  stageIndexAt,
  stageLabel,
} from "@/lib/storefront/order-status"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrder } from "@/components/storefront/queries/orders"
import { ReviewDialog } from "../reviews/review-dialog"
import { TotalsBreakdown } from "../cart/totals-breakdown"
import { OrderStagePill } from "./order-card"

/** Live order tracking — timeline, queue position, ETA and the bill. */
export function OrderTrackView({ orderId }: { orderId: string }) {
  const orderQuery = useStorefrontOrder(orderId)
  const now = useNow(5_000)
  const [reviewOpen, setReviewOpen] = React.useState(false)

  const order = orderQuery.data ?? null

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-24 animate-pulse rounded bg-muted" />
        <div className="h-40 animate-pulse rounded-2xl bg-card" />
        <div className="h-56 animate-pulse rounded-2xl bg-card" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-[14px] font-bold text-[var(--store-ink)]">
          Order not found
        </p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/store-7/orders">← Back to orders</Link>
        </Button>
      </div>
    )
  }

  const stage = stageAt(order, now)
  const index = stageIndexAt(order, now)
  const active = isOrderActive(order, now)
  const queue = queueAheadAt(order, now)
  const scheduledAt = order.scheduledFor ? new Date(order.scheduledFor) : null
  const isFutureSchedule = !!scheduledAt && scheduledAt.getTime() > now

  return (
    <div className="space-y-5 pb-6">
      <Link
        href="/store-7/orders"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#fc8019]"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Orders
      </Link>

      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
            {order.publicReference}
          </h1>
          <OrderStagePill stage={stage} mode={order.mode} />
        </div>
        <p className="text-[12px] text-[var(--store-muted)]">
          {order.mode === "dine_in"
            ? `Dine-in${order.tableLabel ? ` · ${order.tableLabel}` : ""}`
            : order.mode === "pickup"
              ? "Pickup"
              : "Delivery"}
          {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}
        </p>
        <p className="text-[12px] text-[var(--store-muted)]">
          Placed {format(new Date(order.placedAt), "d MMM, h:mm a")} ·{" "}
          {etaLabelFor(order.mode, stage)}
        </p>
      </header>

      {active && queue != null && (
        <div className="rounded-2xl border border-[#fc8019]/30 bg-[#fff1e6]/70 p-3.5">
          <p className="text-[13px] font-extrabold text-[#c2410c]">
            {queue} order{queue === 1 ? "" : "s"} ahead of you
          </p>
          <p className="mt-0.5 text-[11px] text-[#9a5a1a]">
            Your food goes on the fire as soon as the kitchen clears them.
          </p>
        </div>
      )}

      {isFutureSchedule && scheduledAt && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--store-divider)] bg-card p-3.5">
          <CalendarClock
            className="size-4 shrink-0 text-[#fc8019]"
            aria-hidden
          />
          <p className="text-[12px] text-[var(--store-muted)]">
            Scheduled for{" "}
            <span className="font-bold text-[var(--store-ink)]">
              {format(scheduledAt, "d MMM, h:mm a")}
            </span>{" "}
            — the kitchen starts it then.
          </p>
        </div>
      )}

      <section className={STORE_CARD + " p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Order progress
        </h2>
        <ol className="mt-3 space-y-0">
          {ORDER_STAGES.map((step, stepIndex) => {
            const done = stepIndex < index || stage === "completed"
            const current = stepIndex === index && active
            const future = !done && !current
            return (
              <li key={step.id} className="relative flex gap-3 pb-4 last:pb-0">
                {stepIndex < ORDER_STAGES.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-5 left-[9px] h-[calc(100%-12px)] w-0.5",
                      done ? "bg-[#fc8019]" : "bg-[var(--store-divider)]"
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative z-10 mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-2",
                    done
                      ? "border-[#fc8019] bg-[#fc8019] text-white"
                      : current
                        ? "border-[#fc8019] bg-card"
                        : "border-[var(--store-divider)] bg-card"
                  )}
                >
                  {done ? (
                    <Check className="size-3" aria-hidden />
                  ) : current ? (
                    <span
                      className="size-2 animate-pulse rounded-full bg-[#fc8019]"
                      aria-hidden
                    />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      "text-[13px] font-bold",
                      future
                        ? "text-[var(--store-muted)]"
                        : "text-[var(--store-ink)]"
                    )}
                  >
                    {stageLabel(order.mode, step.id)}
                  </div>
                  <div className="text-[11px] text-[var(--store-muted)]">
                    {stageHint(order.mode, step.id)}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        <p className="mt-1 text-[10px] text-[var(--store-muted)]">
          Live demo timeline — updates automatically every few seconds.
        </p>
      </section>

      <section className={STORE_CARD + " space-y-3 p-4"}>
        <h2 className="text-[13px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Items
        </h2>
        <ul className="space-y-2">
          {order.lines.map((line) => (
            <li
              key={line.id}
              className="flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[var(--store-ink)]">
                  {line.quantity} × {line.name}
                </div>
                {(line.variantName || line.addonNames.length > 0) && (
                  <div className="text-[11px] text-[var(--store-muted)]">
                    {[line.variantName, ...line.addonNames]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[13px] font-semibold text-[var(--store-ink)] tabular-nums">
                {formatMoney(line.lineTotal)}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-dashed border-[var(--store-divider)] pt-3">
          <TotalsBreakdown
            mode={order.mode}
            offer={order.promoCode ? { code: order.promoCode } : null}
            totals={{
              subtotal: order.subtotal,
              discount: order.discount,
              tax: order.tax,
              deliveryFee: order.deliveryFee,
              serviceCharge: 0,
              total: order.total,
              freeDelivery:
                order.mode === "delivery" && order.deliveryFee === 0,
            }}
          />
        </div>
        <p className="text-[11px] text-[var(--store-muted)]">
          Paid by {order.paymentMethod}
        </p>
      </section>

      {stage === "completed" && order.rating == null && (
        <Button
          variant="outline"
          className="h-12 w-full rounded-xl text-[12px] font-extrabold tracking-[0.08em] uppercase"
          onClick={() => setReviewOpen(true)}
        >
          <Star className="size-4" aria-hidden />
          Rate this order
        </Button>
      )}

      {order.rating != null && (
        <p className="flex items-center justify-center gap-1 text-[12px] font-semibold text-[var(--store-muted)]">
          <Star
            className="size-3.5 fill-[#fc8019] text-[#fc8019]"
            aria-hidden
          />
          You rated this order {order.rating}/5
        </p>
      )}

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        itemId={order.lines[0]?.itemId ?? null}
        orderId={order.id}
      />
    </div>
  )
}
