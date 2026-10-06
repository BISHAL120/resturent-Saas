"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import { Star } from "lucide-react"

import { cn } from "@/lib/utils"

import { InitialAvatar } from "../common/ui"
import { stageAt } from "@/lib/storefront/order-status"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"
import { useStorefrontReviews } from "@/components/storefront/queries/storefront"
import { ReviewDialog } from "./review-dialog"

/** Rating summary + review list, optionally scoped to one dish. */
export function ReviewsSection({
  itemId,
  title = "Reviews",
  showSummary = false,
}: {
  itemId?: string | null
  title?: string
  showSummary?: boolean
}) {
  const reviews = useStorefrontReviews(itemId)
  const orders = useStorefrontOrders()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const now = useNow(5_000)

  const rows = reviews.data ?? []
  const average =
    rows.length > 0
      ? rows.reduce((sum, review) => sum + review.rating, 0) / rows.length
      : 0

  const reviewableOrder = React.useMemo(() => {
    return (orders.data ?? []).find(
      (order) =>
        !order.cancelled &&
        stageAt(order, now) === "completed" &&
        order.rating == null &&
        (itemId ? order.lines.some((line) => line.itemId === itemId) : true)
    )
  }, [orders.data, itemId, now])

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
          {title}
        </h2>
        <button
          type="button"
          disabled={!reviewableOrder}
          onClick={() => setDialogOpen(true)}
          className="text-[12px] font-bold text-[#fc8019] disabled:text-[var(--store-muted)]"
        >
          Write a review
        </button>
      </div>

      {showSummary && rows.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--store-divider)] bg-card p-3.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[26px] leading-none font-extrabold tabular-nums">
              {average.toFixed(1)}
            </span>
            <div className="flex">
              {[1, 2, 3, 4, 5].map((score) => (
                <Star
                  key={score}
                  className={cn(
                    "size-3.5",
                    score <= Math.round(average)
                      ? "fill-[#fc8019] text-[#fc8019]"
                      : "text-[var(--store-divider)]"
                  )}
                  aria-hidden
                />
              ))}
            </div>
          </div>
          <span className="text-[11px] text-[var(--store-muted)]">
            {rows.length} review{rows.length === 1 ? "" : "s"}
          </span>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--store-divider)] p-4 text-[12px] text-[var(--store-muted)]">
          No reviews yet — be the first once you&apos;ve ordered this.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((review) => (
            <li
              key={review.id}
              className="flex gap-3 rounded-2xl border border-[var(--store-divider)] bg-card p-3.5"
            >
              <InitialAvatar name={review.author} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-bold text-[var(--store-ink)]">
                    {review.author}
                  </span>
                  <span className="flex shrink-0">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <Star
                        key={score}
                        className={cn(
                          "size-3",
                          score <= review.rating
                            ? "fill-[#fc8019] text-[#fc8019]"
                            : "text-[var(--store-divider)]"
                        )}
                        aria-hidden
                      />
                    ))}
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-[var(--store-muted)]">
                  {review.text}
                </p>
                <p className="mt-1 text-[10px] text-[var(--store-muted)]">
                  {formatDistanceToNow(new Date(review.createdAt), {
                    addSuffix: true,
                  })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!reviewableOrder && (
        <p className="text-[10px] text-[var(--store-muted)]">
          Reviews open after a completed order — that keeps ratings honest.
        </p>
      )}

      <ReviewDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        itemId={itemId ?? null}
        orderId={reviewableOrder?.id}
      />
    </section>
  )
}
