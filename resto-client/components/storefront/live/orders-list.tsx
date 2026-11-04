"use client"

/**
 * Guest order history saved on this device.
 */
import * as React from "react"

import Link from "next/link"

import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { savedOrders, type SavedOrder } from "./storage"

export function GuestOrdersList() {
  const [orders, setOrders] = React.useState<SavedOrder[] | null>(null)

  React.useEffect(() => {
    setOrders(savedOrders())
  }, [])

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6">
      <Link href="/" className="text-xs text-muted-foreground hover:underline">
        ← Back to menu
      </Link>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">My orders</h1>

      {orders === null ? (
        <div className="mt-5 h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No orders yet"
            description="Orders placed on this device appear here for tracking."
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {orders.map((order) => (
            <li key={order.reference}>
              <Link
                href={"/orders/" + order.reference}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-primary/40"
              >
                <div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {order.reference}
                  </p>
                  <p className="text-sm font-medium">
                    {formatMoney(order.totalMinor, order.currency)}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {order.placedAt.slice(0, 10)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
