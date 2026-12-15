"use client"

/**
 * Guest order tracking — timeline, items and service calls.
 */
import * as React from "react"

import Link from "next/link"
import { useParams } from "next/navigation"

import { EmptyState } from "@/components/dashboard/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"
import {
  deliveryStatusLabel,
  formatDeliveryAddress,
} from "@/lib/delivery"
import { GuestRealtime } from "@/lib/realtime/provider"
import { fulfillmentLabel } from "@/lib/storefront"

import {
  useCallWaiter,
  useSubmitReview,
  useTrackedOrder,
} from "./queries"
import { tokenFor } from "./storage"

const CALLS = [
  { type: "water", label: "Water" },
  { type: "cutlery", label: "Cutlery" },
  { type: "assistance", label: "Assistance" },
  { type: "bill", label: "Bill" },
] as const

const STEP_LABELS: Record<string, string> = {
  placed: "Order placed",
  accepted: "Kitchen accepted",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  served: "Served",
  completed: "Completed",
}

export function OrderTrack() {
  const params = useParams<{ reference: string }>()
  const reference = params?.reference ?? ""
  const [token, setToken] = React.useState<string | null>(null)
  const [called, setCalled] = React.useState<string | null>(null)

  React.useEffect(() => {
    setToken(tokenFor(reference))
  }, [reference])

  const query = useTrackedOrder(reference, token)

  const call = useCallWaiter(reference, token)
  const submitReview = useSubmitReview(reference, token)
  const [rating, setRating] = React.useState(5)
  const [reviewText, setReviewText] = React.useState("")

  if (token === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-sm text-muted-foreground">
        Loading order…
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 space-y-3">
        <EmptyState
          title="Order not found on this device"
          description="Tracking requires the token created with the order. Open it from the device used to place it."
        />
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/orders">My orders</Link>
        </Button>
      </div>
    )
  }

  if (!query.data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      </div>
    )
  }

  const { order, tableLabel, timeline, deliveryEtaMinutes } = query.data
  const currency = order.currency
  const isDelivery = order.channel === "delivery"
  const deliveryAddress = formatDeliveryAddress(order.deliveryAddress)
  const paid = order.paymentStatus === "paid"

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 space-y-5">
      <GuestRealtime reference={reference} token={token} />
      <header>
        <Link href="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to menu
        </Link>
        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Order {order.publicReference}</h1>
          <Badge variant="outline" className="capitalize">
            {order.status}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {tableLabel ?? fulfillmentLabel(order.channel)} ·{" "}
          {formatMoney(order.totalMinor, currency)}
        </p>
      </header>

      {isDelivery && (
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Delivery</h2>
            <Badge variant="outline" className="capitalize">
              {deliveryStatusLabel(order.deliveryStatus)}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {order.deliveryStatus === "delivered"
              ? "Delivered. Enjoy your meal!"
              : deliveryEtaMinutes
                ? "Estimated " + deliveryEtaMinutes + " minutes from order time."
                : "We will update this page as your order progresses."}
          </p>
          {deliveryAddress && (
            <p className="mt-2 text-sm">{deliveryAddress}</p>
          )}
          {order.deliveryInstructions && (
            <p className="mt-1 text-xs text-muted-foreground">
              Instructions: {order.deliveryInstructions}
            </p>
          )}
          {order.deliveryAssigneeName && (
            <p className="mt-1 text-xs text-muted-foreground">
              Courier: {order.deliveryAssigneeName}
            </p>
          )}
          {order.deliveryFeeMinor > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              Delivery fee: {formatMoney(order.deliveryFeeMinor, currency)}
            </p>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Payment</h2>
          <Badge variant="outline" className="capitalize">
            {paid ? "Paid" : "Payment due"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {paid
            ? "Payment received. Thank you."
            : isDelivery
              ? "Pay cash or card when your order arrives. Staff collect the payment at the door."
              : "Pay cash or card at the counter when you receive your order."}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">Progress</h2>
        <ol className="space-y-2">
          {timeline.map((step) => (
            <li key={step.key} className="flex items-center justify-between gap-3 text-sm">
              <span className={step.done ? "font-medium" : "text-muted-foreground"}>
                {step.done ? "✓" : "○"} {STEP_LABELS[step.key] ?? step.key}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {step.at ? step.at.slice(11, 16) : "—"}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-border bg-card divide-y divide-border">
        {order.items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>
              <span className="tabular-nums">{item.quantity}×</span> {item.nameSnapshot}
            </span>
            <span className="tabular-nums">{formatMoney(item.lineTotalMinor, currency)}</span>
          </div>
        ))}
      </section>

      {order.status === "completed" && (
        <section className="rounded-2xl border border-border bg-card p-4">
          {query.data.review ? (
            <>
              <h2 className="text-sm font-semibold">Thanks for your review</h2>
              <p className="mt-1 text-sm text-amber-600">
                {"★".repeat(query.data.review.rating)}
                <span className="text-muted-foreground">
                  {"★".repeat(Math.max(0, 5 - query.data.review.rating))}
                </span>
              </p>
              {query.data.review.text && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {query.data.review.text}
                </p>
              )}
              {query.data.review.status === "hidden" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  This review is being checked by the restaurant.
                </p>
              )}
            </>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                submitReview.mutate({
                  rating,
                  ...(reviewText.trim() ? { text: reviewText.trim() } : {}),
                })
              }}
            >
              <h2 className="text-sm font-semibold">How was your order?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Your review helps the restaurant improve.
              </p>
              <div className="mt-3 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} star${value === 1 ? "" : "s"}`}
                    className={
                      "text-2xl leading-none transition-colors " +
                      (value <= rating ? "text-amber-500" : "text-muted-foreground/40")
                    }
                    onClick={() => setRating(value)}
                  >
                    ★
                  </button>
                ))}
              </div>
              <textarea
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="Tell us what you liked or what we can improve (optional)"
                className="mt-3 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
              />
              {submitReview.isError && (
                <p className="mt-2 text-xs text-destructive">
                  {submitReview.error instanceof Error
                    ? submitReview.error.message
                    : "Could not submit your review."}
                </p>
              )}
              <Button
                type="submit"
                className="mt-3 rounded-xl"
                disabled={submitReview.isPending}
              >
                {submitReview.isPending ? "Submitting…" : "Submit review"}
              </Button>
            </form>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Need something?</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Call a member of staff to your table.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CALLS.map((option) => (
            <Button
              key={option.type}
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              disabled={call.isPending}
              onClick={() =>
                call.mutate(
                  { type: option.type },
                  { onSuccess: () => setCalled(option.label) },
                )
              }
            >
              {option.label}
            </Button>
          ))}
        </div>
        {called && (
          <p className="mt-2 text-xs text-emerald-600">
            A member of staff has been notified ({called}).
          </p>
        )}
        {call.isError && (
          <p className="mt-2 text-xs text-destructive">
            {call.error instanceof Error ? call.error.message : "Could not call staff."}
          </p>
        )}
      </section>
    </div>
  )
}
