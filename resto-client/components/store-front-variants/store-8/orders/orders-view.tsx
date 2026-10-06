"use client"

import * as React from "react"
import Link from "next/link"
import { ReceiptText } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { StorefrontOrder } from "@/lib/mock-data/storefront"
import { isOrderActive } from "@/lib/storefront/order-status"
import { reorderPlan } from "@/lib/storefront/reorder"
import { addItemToCart, syncLoyaltyWithOrders } from "@/lib/storefront/state"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"
import { useStorefrontCatalog } from "@/components/storefront/queries/storefront"
import { cn } from "@/lib/utils"

import { ChipButton, EmptyState, Skeleton } from "../common/ui"
import { OrderCard } from "./order-card"

/** Current + past orders with reorder (spec §27). */
export function OrdersView() {
  const orders = useStorefrontOrders()
  const catalog = useStorefrontCatalog()
  const now = useNow(5_000)
  const [tab, setTab] = React.useState<"current" | "past">("current")

  const rows = React.useMemo(() => orders.data ?? [], [orders.data])

  React.useEffect(() => {
    syncLoyaltyWithOrders(rows, now)
  }, [rows, now])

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
    toast.success("✓ Added to cart")
  }

  const current = React.useMemo(
    () => rows.filter((order) => isOrderActive(order, now)),
    [rows, now]
  )
  const past = React.useMemo(
    () => rows.filter((order) => !isOrderActive(order, now)),
    [rows, now]
  )

  return (
    <div className="space-y-4 pt-3">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Orders
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          Track live orders and reorder your favourites.
        </p>
      </header>

      <div className="flex gap-2">
        <ChipButton
          active={tab === "current"}
          onClick={() => setTab("current")}
        >
          Current
          <span className="opacity-70">{current.length}</span>
        </ChipButton>
        <ChipButton active={tab === "past"} onClick={() => setTab("past")}>
          Past
          <span className="opacity-70">{past.length}</span>
        </ChipButton>
      </div>

      {orders.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      )}

      {!orders.isLoading && tab === "current" && (
        <div className="space-y-3">
          {current.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="size-6" aria-hidden />}
              title="No live orders"
              description="Hungry? The kitchen is open."
              action={
                <Button
                  asChild
                  className="h-11 rounded-[12px] px-6 text-[14px] font-semibold"
                >
                  <Link href="/store-8/menu">Browse Menu</Link>
                </Button>
              }
            />
          ) : (
            current.map((order) => (
              <OrderCard key={order.id} order={order} now={now} />
            ))
          )}
        </div>
      )}

      {!orders.isLoading && tab === "past" && (
        <div className={cn("space-y-3")}>
          {past.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="size-6" aria-hidden />}
              title="No past orders"
              description="Your order history will appear here."
            />
          ) : (
            past.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                now={now}
                onReorder={reorder}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}
