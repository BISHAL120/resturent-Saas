"use client"

import Link from "next/link"
import { format } from "date-fns"
import { ArrowLeft, CalendarClock, Check } from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { cn } from "@/lib/utils"

import { Skeleton } from "../common/ui"
import { CartTotals } from "../cart/totals"
import { StagePill } from "./order-card"

/** Order tracking (spec §27) — vertical ✓ ● ○ progress, queue, bill. */
export function OrderTrackView({ orderId }: { orderId: string }) {
  const orderQuery = useStorefrontOrder(orderId)
  const now = useNow(5_000)
  const order = orderQuery.data ?? null

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-4 pt-3">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="space-y-3 py-16 text-center">
        <p className="text-[16px] font-semibold text-[var(--foreground)]">
          Order not found
        </p>
        <Button asChild variant="outline" className="rounded-[12px]">
          <Link href="/store-8/orders">← Back to orders</Link>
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
    <div className="space-y-4 pt-3">
      <Link
        href="/store-8/orders"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand)]"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Orders
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-mono text-[22px] leading-7 font-bold text-[var(--foreground)]">
            {order.publicReference}
          </h1>
          <StagePill stage={stage} mode={order.mode} />
        </div>
        <p className="text-[13px] text-[var(--store8-text-secondary)]">
          {order.mode === "dine_in"
            ? `Dine In${order.tableLabel ? ` · ${order.tableLabel}` : ""}`
            : order.mode === "pickup"
              ? "Pickup"
              : "Delivery"}
          {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}
        </p>
        <p className="text-[13px] text-[var(--store8-text-secondary)]">
          Placed {format(new Date(order.placedAt), "d MMM, h:mm a")} ·{" "}
          {etaLabelFor(order.mode, stage)}
        </p>
      </header>

      {active && queue != null && (
        <div className="rounded-[14px] bg-[var(--brand-soft)] p-4">
          <p className="text-[15px] font-semibold text-[var(--brand)]">
            {queue} order{queue === 1 ? "" : "s"} ahead of you
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--store8-text-secondary)]">
            Your food goes on the fire as soon as the kitchen clears them.
          </p>
        </div>
      )}

      {isFutureSchedule && scheduledAt && (
        <div className="flex items-center gap-2.5 rounded-[14px] bg-[var(--store8-surface)] p-3.5">
          <CalendarClock
            className="size-4 shrink-0 text-[var(--brand)]"
            aria-hidden
          />
          <p className="text-[13px] text-[var(--store8-text-secondary)]">
            Scheduled for{" "}
            <span className="font-semibold text-[var(--foreground)]">
              {format(scheduledAt, "d MMM, h:mm a")}
            </span>
          </p>
        </div>
      )}

      <section className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
          Order Progress
        </h2>
        <ol className="mt-3">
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
                      done ? "bg-[var(--brand)]" : "bg-[var(--border)]"
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative z-10 mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-2",
                    done
                      ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                      : current
                        ? "border-[var(--brand)] bg-card"
                        : "border-[var(--border)] bg-card"
                  )}
                >
                  {done ? (
                    <Check className="size-3" aria-hidden />
                  ) : current ? (
                    <span
                      className="size-2 animate-pulse rounded-full bg-[var(--brand)]"
                      aria-hidden
                    />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      "text-[14px] font-semibold",
                      future
                        ? "text-[var(--store8-text-muted)]"
                        : "text-[var(--foreground)]"
                    )}
                  >
                    {stageLabel(order.mode, step.id)}
                  </div>
                  <div className="text-[12px] text-[var(--store8-text-secondary)]">
                    {stageHint(order.mode, step.id)}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        <p className="mt-1 text-[11px] text-[var(--store8-text-muted)]">
          Updates automatically every few seconds.
        </p>
      </section>

      <section className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
          Items
        </h2>
        <ul className="mt-3 space-y-2">
          {order.lines.map((line) => (
            <li
              key={line.id}
              className="flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-[var(--foreground)]">
                  {line.quantity} × {line.name}
                </div>
                {(line.variantName || line.addonNames.length > 0) && (
                  <div className="text-[12px] text-[var(--store8-text-secondary)]">
                    {[line.variantName, ...line.addonNames]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[14px] font-medium text-[var(--foreground)] tabular-nums">
                {formatMoney(line.lineTotal)}
              </span>
            </li>
          ))}
        </ul>
        {order.note && (
          <p className="mt-3 rounded-[12px] bg-[var(--store8-surface)] p-3 text-[12px] text-[var(--store8-text-secondary)]">
            <span className="font-semibold text-[var(--foreground)]">
              Order note:
            </span>{" "}
            {order.note}
          </p>
        )}
        <div className="mt-3 border-t border-dashed border-[var(--border)] pt-3">
          <CartTotals
            mode={order.mode}
            promoCode={order.promoCode}
            totals={{
              subtotal: order.subtotal,
              discount: order.discount,
              tax: order.tax,
              deliveryFee: order.deliveryFee,
              serviceCharge: order.serviceChargeMinor ?? 0,
              total: order.total,
              freeDelivery:
                order.mode === "delivery" && order.deliveryFee === 0,
            }}
          />
        </div>
      </section>
    </div>
  )
}
