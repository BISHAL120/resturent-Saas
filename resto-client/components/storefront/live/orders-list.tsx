"use client"

/**
 * Guest order history saved on this device.
 */
import * as React from "react"

import Link from "next/link"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { useGuestLoyalty, useGuestProfile } from "./queries"
import { clearSavedOrders, savedOrders, type SavedOrder } from "./storage"
import { useGuestVisitor } from "./visitor"

export function GuestOrdersList() {
  const [orders, setOrders] = React.useState<SavedOrder[] | null>(null)
  const [resetOpen, setResetOpen] = React.useState(false)
  const { visitorId, reset } = useGuestVisitor()
  const profile = useGuestProfile(visitorId)
  const loyalty = useGuestLoyalty(visitorId)

  React.useEffect(() => {
    setOrders(savedOrders())
  }, [])

  const stamps = loyalty.data?.stamps ?? 0
  const target = loyalty.data?.target ?? 5
  const progress = Math.min(100, Math.round((stamps / target) * 100))

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6">
      <Link href="/" className="text-xs text-muted-foreground hover:underline">
        ← Back to menu
      </Link>
      <div className="mt-1 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">My orders</h1>
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/profile">Profile</Link>
        </Button>
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">
              {profile.data?.displayName ?? "Guest"}
            </p>
            <p className="text-xs text-muted-foreground">
              {loyalty.data?.known
                ? `${stamps} of ${target} loyalty stamps`
                : "This device is recognised anonymously."}
            </p>
          </div>
          <span className="text-xs font-medium tabular-nums text-primary">
            {stamps}/{target}
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: progress + "%" }}
          />
        </div>
        {(loyalty.data?.rewardsAvailable ?? 0) > 0 && (
          <p className="mt-2 text-xs text-emerald-600">
            {loyalty.data?.rewardsAvailable} reward
            {loyalty.data?.rewardsAvailable === 1 ? "" : "s"} ready to use at checkout.
          </p>
        )}
      </div>

      <div className="mt-2 flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          className="rounded-xl text-xs"
          onClick={() => setResetOpen(true)}
        >
          Reset guest identity
        </Button>
      </div>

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

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset guest identity?"
        description="This clears the anonymous visitor ID and the order links saved in this browser. Orders already placed are not deleted from the restaurant."
        confirmLabel="Reset"
        destructive
        onConfirm={() => {
          reset()
          clearSavedOrders()
          setOrders([])
          setResetOpen(false)
        }}
      />
    </div>
  )
}
