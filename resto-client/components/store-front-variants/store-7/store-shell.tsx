"use client"

/**
 * Store-7 shell — the customer app chrome: scoped theme, sticky brand
 * header, bottom navigation, floating cart bar and the call-waiter
 * affordance. Every /store-7 route renders inside it.
 */
import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Bell, ShoppingBag, Star } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"

import { BottomNav } from "./common/bottom-nav"
import { CallWaiter } from "./common/call-waiter"
import { FloatingCartBar } from "./common/floating-cart-bar"
import { NotificationsSheet } from "./common/notifications-sheet"
import { ItemSheetProvider } from "./dish/item-sheet"
import {
  ensureVisitorId,
  notificationReadStore,
  setTableLabel,
  useCartCount,
  useTableContext,
} from "@/lib/storefront/state"
import {
  useStorefrontNotifications,
  useStorefrontRestaurant,
} from "@/components/storefront/queries/storefront"

export function StoreShell({
  tenantName,
  children,
}: {
  tenantName: string
  children: React.ReactNode
}) {
  React.useEffect(() => {
    ensureVisitorId()
  }, [])

  return (
    <ItemSheetProvider>
      <div className="store-scope min-h-[100dvh] bg-[var(--store-canvas)] text-[var(--store-ink)]">
        <StoreHeader tenantName={tenantName} />
        <main className="mx-auto w-full max-w-3xl px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
        <FloatingCartBar />
        <CallWaiter />
        <BottomNav />
        <React.Suspense fallback={null}>
          <TableBootstrap />
        </React.Suspense>
      </div>
    </ItemSheetProvider>
  )
}

function StoreHeader({ tenantName }: { tenantName: string }) {
  const restaurant = useStorefrontRestaurant()
  const table = useTableContext()
  const cartCount = useCartCount()
  const notifications = useStorefrontNotifications()
  const readIds = notificationReadStore.useStore()
  const [notificationsOpen, setNotificationsOpen] = React.useState(false)

  const unread = (notifications.data ?? []).filter(
    (n) => !n.read && !readIds.includes(n.id)
  ).length

  const initials =
    tenantName
      .trim()
      .split(/\s+/)
      .map((word) => word[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S7"

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--store-divider)] bg-[var(--store-canvas)]/95 backdrop-blur supports-backdrop-filter:bg-[var(--store-canvas)]/85">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5 px-4 py-2.5">
        <div
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#fc8019] to-[#e8590c] text-[13px] font-extrabold text-white"
        >
          {initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14px] font-extrabold tracking-tight">
              {tenantName}
            </span>
            {table.tableLabel && (
              <span className="shrink-0 rounded-full bg-[#fff1e6] px-2 py-0.5 text-[10px] font-bold text-[#b45309]">
                {table.tableLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--store-muted)]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#1f7a4d]">
              <span
                className="size-1.5 rounded-full bg-[#48c479]"
                aria-hidden
              />
              Open
            </span>
            <span aria-hidden>·</span>
            <span>{restaurant.delivery.etaLabel}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-0.5 font-semibold">
              <Star
                className="size-3 fill-[#fc8019] text-[#fc8019]"
                aria-hidden
              />
              {restaurant.rating}
            </span>
          </div>
        </div>

        <button
          type="button"
          aria-label={
            unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
          }
          onClick={() => setNotificationsOpen(true)}
          className="relative grid size-10 shrink-0 place-items-center rounded-full border border-[var(--store-divider)] bg-card"
        >
          <Bell className="size-[18px]" aria-hidden />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-[#fc8019] px-1 py-0.5 text-[9px] font-bold text-white">
              {unread}
            </span>
          )}
        </button>

        <Link
          href="/store-7/cart"
          aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}
          className={cn(
            "relative grid size-10 shrink-0 place-items-center rounded-full border border-[var(--store-divider)] bg-card"
          )}
        >
          <ShoppingBag className="size-[18px]" aria-hidden />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-[#fc8019] px-1 py-0.5 text-[9px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </Link>
      </div>

      <NotificationsSheet
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
      />
    </header>
  )
}

/** Reads `?table=` on any storefront URL and remembers the table. */
function TableBootstrap() {
  const searchParams = useSearchParams()
  const tableParam = searchParams.get("table")
  const table = useTableContext()

  const currentLabel = table.tableLabel

  React.useEffect(() => {
    if (!tableParam) return
    const cleaned = tableParam
      .trim()
      .replace(/[^0-9a-zA-Z-]/g, "")
      .slice(0, 8)
    if (!cleaned) return
    const label = `Table ${cleaned}`
    if (currentLabel === label) return
    setTableLabel(label)
    toast.success(`Dine-in · ${label}`, { id: "storefront-table" })
  }, [tableParam, currentLabel])

  return null
}
