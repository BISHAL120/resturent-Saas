"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Gift,
  House,
  ReceiptText,
  UserRound,
  UtensilsCrossed,
} from "lucide-react"

import { isOrderActive } from "@/lib/storefront/order-status"
import { syncLoyaltyWithOrders } from "@/lib/storefront/state"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"
import { cn } from "@/lib/utils"

import { NAV_SHADOW } from "./ui"

const TABS = [
  {
    href: "/store-8",
    label: "Home",
    icon: House,
    exact: true,
    match: [] as string[],
  },
  {
    href: "/store-8/menu",
    label: "Menu",
    icon: UtensilsCrossed,
    exact: false,
    match: [
      "/store-8/menu",
      "/store-8/category",
      "/store-8/food",
      "/store-8/search",
    ],
  },
  {
    href: "/store-8/orders",
    label: "Orders",
    icon: ReceiptText,
    exact: false,
    match: ["/store-8/orders"],
  },
  {
    href: "/store-8/rewards",
    label: "Rewards",
    icon: Gift,
    exact: false,
    match: ["/store-8/rewards"],
  },
  {
    href: "/store-8/profile",
    label: "Profile",
    icon: UserRound,
    exact: false,
    match: ["/store-8/profile", "/store-8/favorites", "/store-8/addresses"],
  },
]

export function BottomNav() {
  const pathname = usePathname() ?? ""
  const orders = useStorefrontOrders()
  const now = useNow(5_000)

  // Complete the pending loyalty visit as soon as any order finishes.
  React.useEffect(() => {
    syncLoyaltyWithOrders(orders.data ?? [], now)
  }, [orders.data, now])

  const activeOrders = React.useMemo(
    () =>
      (orders.data ?? []).filter((order) => isOrderActive(order, now)).length,
    [orders.data, now]
  )

  const isActive = (tab: (typeof TABS)[number]) => {
    if (tab.exact) return pathname === tab.href
    return tab.match.some((prefix) => pathname.startsWith(prefix))
  }

  return (
    <nav
      aria-label="Storefront sections"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-[var(--store8-border-soft)] bg-card",
        NAV_SHADOW
      )}
    >
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((tab) => {
          const active = isActive(tab)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-[68px] flex-col items-center justify-center gap-1 text-[11px] font-medium tracking-wide transition-colors",
                active
                  ? "text-[var(--brand)]"
                  : "text-[var(--store8-text-muted)] hover:text-[var(--foreground)]"
              )}
            >
              <span className="relative">
                <tab.icon
                  className="size-[22px]"
                  strokeWidth={active ? 2.2 : 2}
                  aria-hidden
                />
                {tab.href === "/store-8/orders" && activeOrders > 0 && (
                  <span className="absolute -top-1.5 -right-2 grid min-w-4 place-items-center rounded-full bg-[var(--brand)] px-1 py-0.5 text-[9px] font-bold text-[var(--primary-foreground)]">
                    {activeOrders}
                    <span className="sr-only"> active orders</span>
                  </span>
                )}
              </span>
              {tab.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
