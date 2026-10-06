"use client"

import Link from "next/link"
import { toast } from "sonner"

import type { StorefrontOffer } from "@/lib/mock-data/storefront"
import { setCartPromo } from "@/lib/storefront/state"
import {
  useStorefrontCatalog,
  useStorefrontOffers,
} from "@/components/storefront/queries/storefront"

import { DishImage } from "../common/ui"
import { SectionRail } from "../home/section-rail"

function badgeFor(offer: StorefrontOffer): string | null {
  if (offer.valueType === "percent") return `${offer.value}% OFF`
  if (offer.valueType === "fixed" && offer.value > 0) {
    return `৳${offer.value / 100} OFF`
  }
  if (offer.valueType === "freebie") return "FREE"
  return null
}

/** All promotions plus the combo collection. */
export function OffersView() {
  const offers = useStorefrontOffers()
  const catalog = useStorefrontCatalog()
  const rows = offers.data ?? []

  const combos = (catalog.data?.items ?? []).filter(
    (item) => item.categoryId === "cat_combos" && !item.soldOut
  )

  function apply(offer: StorefrontOffer) {
    if (!offer.code) return
    setCartPromo(offer.code)
    toast.success(`✓ ${offer.code} applied at checkout`)
  }

  return (
    <div className="space-y-6 pt-3">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Offers & Combos
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)]">
          Apply a code in the cart, or grab a combo built for sharing.
        </p>
      </header>

      <div className="space-y-4">
        {rows.map((offer) => {
          const badge = badgeFor(offer)
          return (
            <article
              key={offer.id}
              className="overflow-hidden rounded-[16px] bg-card shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
            >
              <div className="relative">
                <DishImage
                  src={offer.imageUrl}
                  alt={offer.title}
                  className="aspect-video w-full"
                  sizes="(max-width: 768px) 100vw, 640px"
                  rounded="rounded-none"
                />
                {badge && (
                  <span className="absolute top-3 left-3 rounded-[8px] bg-[var(--brand)] px-2.5 py-1 text-[12px] font-semibold text-[var(--primary-foreground)]">
                    {badge}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="text-[15px] leading-5 font-semibold text-[var(--foreground)]">
                    {offer.title}
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-[var(--store8-text-secondary)]">
                    {offer.description}
                  </p>
                  {offer.minOrderMinor != null && (
                    <p className="mt-1 text-[12px] text-[var(--store8-text-muted)] tabular-nums">
                      Min order ৳{offer.minOrderMinor / 100}
                    </p>
                  )}
                </div>
                {offer.code && offer.valueType !== "freebie" ? (
                  <button
                    type="button"
                    onClick={() => apply(offer)}
                    className="h-10 shrink-0 rounded-[10px] bg-[var(--brand)] px-4 text-[13px] font-semibold text-[var(--primary-foreground)]"
                  >
                    Order Now
                  </button>
                ) : offer.valueType === "freebie" ? (
                  <span className="shrink-0 rounded-[10px] border border-[var(--border)] px-4 py-2.5 text-[12px] font-semibold text-[var(--store8-text-secondary)]">
                    In-store offer
                  </span>
                ) : (
                  <Link
                    href="/store-8/menu"
                    className="inline-flex h-10 shrink-0 items-center rounded-[10px] border border-[var(--brand)] px-4 text-[13px] font-semibold text-[var(--brand)]"
                  >
                    Order Now
                  </Link>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <SectionRail
        title="Combo Deals"
        href="/store-8/category/combos"
        items={combos}
      />

      <p className="text-[12px] text-[var(--store8-text-muted)]">
        Discounts apply at checkout and can&apos;t be combined unless stated.
      </p>
    </div>
  )
}
