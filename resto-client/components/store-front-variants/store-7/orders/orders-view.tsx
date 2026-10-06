"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { StorefrontOrder } from "@/lib/mock-data/storefront"

import { ChipButton } from "../common/ui"
import { addItemToCart } from "@/lib/storefront/state"
import { isOrderActive } from "@/lib/storefront/order-status"
import { reorderPlan } from "@/lib/storefront/reorder"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"
import { useStorefrontCatalog } from "@/components/storefront/queries/storefront"
import { OrderCard } from "./order-card"
import { ReviewDialog } from "../reviews/review-dialog"

/** Current + past orders with reorder and rating. */
export function OrdersView() {
  const orders = useStorefrontOrders()
  const catalog = useStorefrontCatalog()
  const now = useNow(5_000)
  const [tab, setTab] = React.useState<"current" | "history">("current")
  const [reviewOrder, setReviewOrder] = React.useState<StorefrontOrder | null>(
    null
  )

  const rows = React.useMemo(() => orders.data ?? [], [orders.data])

  const current = React.useMemo(
    () => rows.filter((order) => isOrderActive(order, now)),
    [rows, now]
  )
  const history = React.useMemo(
    () => rows.filter((order) => !isOrderActive(order, now)),
    [rows, now]
  )

  function reorder(order: StorefrontOrder) {
    const plan = reorderPlan(order, catalog.data?.items ?? [])
    if (plan.length === 0) {
      toast.error("Those dishes aren't available right now.")
      return
    }
    for (const entry of plan) {
      addItemToCart(entry.item, {
        variantId: entry.variantId,
        addonIds: entry.addonIds,
        quantity: entry.quantity,
      })
    }
    toast.success("Added to cart — review and check out")
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Your orders
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          Track live orders, reorder favourites, rate what you loved.
        </p>
      </header>

      <div className="flex gap-2">
        <ChipButton
          active={tab === "current"}
          onClick={() => setTab("current")}
        >
          Current
          <span className="tabular-nums opacity-70">{current.length}</span>
        </ChipButton>
        <ChipButton
          active={tab === "history"}
          onClick={() => setTab("history")}
        >
          History
          <span className="tabular-nums opacity-70">{history.length}</span>
        </ChipButton>
      </div>

      {orders.isLoading && (
        <div className="space-y-2">
          <div className="h-28 animate-pulse rounded-2xl bg-card" />
          <div className="h-28 animate-pulse rounded-2xl bg-card" />
        </div>
      )}

      {!orders.isLoading && tab === "current" && (
        <>
          {current.length === 0 ? (
            <div className="space-y-3 py-14 text-center">
              <p className="text-[14px] font-bold text-[var(--store-ink)]">
                No live orders
              </p>
              <p className="text-[12px] text-[var(--store-muted)]">
                Hungry? The kitchen is open.
              </p>
              <Button asChild className="h-11 rounded-xl px-6">
                <Link href="/store-7/menu">Browse menu</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {current.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  now={now}
                  onRate={setReviewOrder}
                />
              ))}
            </div>
          )}
        </>
      )}

      {!orders.isLoading && tab === "history" && (
        <>
          {history.length === 0 ? (
            <p className="py-14 text-center text-[12px] text-[var(--store-muted)]">
              Past orders will appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {history.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  now={now}
                  onRate={setReviewOrder}
                  onReorder={reorder}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ReviewDialog
        open={reviewOrder !== null}
        onOpenChange={(open) => !open && setReviewOrder(null)}
        itemId={reviewOrder?.lines[0]?.itemId ?? null}
        orderId={reviewOrder?.id}
      />
    </div>
  )
}
