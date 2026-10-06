"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight } from "lucide-react"

import { formatMoney } from "@/lib/storefront/format"
import { cartSubtotal } from "@/lib/storefront/pricing"
import { useCart, useCartCount } from "@/lib/storefront/state"
import { cn } from "@/lib/utils"

import { FLOAT_SHADOW } from "./ui"

/** Sticky cart bar above the bottom navigation (spec §21). */
export function StickyCartBar() {
  const pathname = usePathname() ?? ""
  const cart = useCart()
  const count = useCartCount()

  const hidden =
    count === 0 ||
    pathname.startsWith("/store-8/cart") ||
    pathname.startsWith("/store-8/checkout") ||
    pathname.startsWith("/store-8/food")

  if (hidden) return null

  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 sm:inset-x-auto sm:left-1/2 sm:w-[420px] sm:-translate-x-1/2">
      <Link
        href="/store-8/cart"
        className={cn(
          "flex h-[58px] items-center justify-between gap-3 rounded-[14px] bg-[var(--brand)] px-4 text-[var(--primary-foreground)] transition-transform active:scale-[0.99]",
          FLOAT_SHADOW
        )}
      >
        <span className="text-[14px] font-semibold">
          {count} item{count === 1 ? "" : "s"}
        </span>
        <span className="inline-flex items-center gap-1 text-[14px] font-semibold tabular-nums">
          {formatMoney(cartSubtotal(cart.lines))}
          <span className="mx-0.5 opacity-70" aria-hidden>
            ·
          </span>
          View Cart
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </Link>
    </div>
  )
}
