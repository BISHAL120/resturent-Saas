"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight, ShoppingBag } from "lucide-react"

import { cn } from "@/lib/utils"

import { formatMoney } from "@/lib/storefront/format"
import { cartSubtotal } from "@/lib/storefront/pricing"
import { useCart, useCartCount, useLocale } from "@/lib/storefront/state"

/** Sticky cart bar, hidden on the cart/checkout screens themselves. */
export function FloatingCartBar() {
  const pathname = usePathname() ?? ""
  const cart = useCart()
  const count = useCartCount()
  const { t } = useLocale()

  const hidden =
    count === 0 ||
    pathname.startsWith("/store-7/cart") ||
    pathname.startsWith("/store-7/checkout") ||
    pathname.startsWith("/store-7/food")

  if (hidden) return null

  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 sm:inset-x-auto sm:left-1/2 sm:w-[420px] sm:-translate-x-1/2">
      <Link
        href="/store-7/cart"
        className={cn(
          "flex h-14 items-center justify-between gap-3 rounded-2xl bg-[#fc8019] px-4 text-white",
          "shadow-[0_10px_28px_-10px_rgba(252,128,25,0.7)] transition-transform active:scale-[0.99]"
        )}
      >
        <span className="inline-flex items-center gap-2 text-[13px] font-extrabold tracking-[0.08em] uppercase">
          <ShoppingBag className="size-4" aria-hidden />
          {count} item{count === 1 ? "" : "s"} ·{" "}
          {formatMoney(cartSubtotal(cart.lines))}
        </span>
        <span className="inline-flex items-center gap-0.5 text-[13px] font-extrabold tracking-[0.08em] uppercase">
          {t("cta.viewCart")}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </Link>
    </div>
  )
}
