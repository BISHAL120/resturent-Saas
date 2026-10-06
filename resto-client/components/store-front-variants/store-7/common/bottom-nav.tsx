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

import { cn } from "@/lib/utils"

import { isOrderActive } from "@/lib/storefront/order-status"
import { syncLoyaltyWithOrders, useLocale } from "@/lib/storefront/state"
import { useNow } from "@/lib/storefront/use-now"
import { useStorefrontOrders } from "@/components/storefront/queries/orders"

const TABS = [
  { href: "/store-7", key: "nav.home", icon: House, match: ["/store-7"] },
  {
    href: "/store-7/menu",
    key: "nav.menu",
    icon: UtensilsCrossed,
    match: [
      "/store-7/menu",
      "/store-7/category",
      "/store-7/food",
      "/store-7/search",
    ],
  },
  {
    href: "/store-7/orders",
    key: "nav.orders",
    icon: ReceiptText,
    match: ["/store-7/orders"],
  },
  {
    href: "/store-7/loyalty",
    key: "nav.loyalty",
    icon: Gift,
    match: ["/store-7/loyalty"],
  },
  {
    href: "/store-7/profile",
    key: "nav.profile",
    icon: UserRound,
    match: ["/store-7/profile", "/store-7/favorites", "/store-7/addresses"],
  },
]

export function BottomNav() {
  const pathname = usePathname() ?? ""
  const { t } = useLocale()
  const orders = useStorefrontOrders()
  const now = useNow(5_000)

  // The nav is mounted on every storefront route — complete the pending
  // loyalty visit as soon as any order finishes, not only on /orders.
  React.useEffect(() => {
    syncLoyaltyWithOrders(orders.data ?? [], now)
  }, [orders.data, now])

  const activeOrders = React.useMemo(
    () =>
      (orders.data ?? []).filter((order) => isOrderActive(order, now)).length,
    [orders.data, now]
  )

  const isActive = (tab: (typeof TABS)[number]) => {
    if (tab.href === "/store-7") return pathname === "/store-7"
    return tab.match.some((prefix) => pathname.startsWith(prefix))
  }

  return (
    <nav
      aria-label="Storefront sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--store-divider)] bg-card/95 backdrop-blur supports-backdrop-filter:bg-card/85"
    >
      <div className="mx-auto grid w-full max-w-3xl grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((tab) => {
          const active = isActive(tab)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-16 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-wide",
                active
                  ? "text-[#fc8019]"
                  : "text-[var(--store-muted)] hover:text-[var(--store-ink)]"
              )}
            >
              <span className="relative">
                <tab.icon className="size-5" aria-hidden />
                {tab.href === "/store-7/orders" && activeOrders > 0 && (
                  <span className="absolute -top-1.5 -right-2 grid min-w-4 place-items-center rounded-full bg-[#fc8019] px-1 py-0.5 text-[9px] font-bold text-white">
                    {activeOrders}
                  </span>
                )}
              </span>
              {t(tab.key)}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
