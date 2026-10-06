"use client"

import Link from "next/link"
import { toast } from "sonner"

import type { StorefrontOffer } from "@/lib/mock-data/storefront"
import { setCartPromo } from "@/lib/storefront/state"

import { DishImage, SectionHeader } from "../common/ui"
import { useStorefrontOffers } from "@/components/storefront/queries/storefront"

function badgeFor(offer: StorefrontOffer): string | null {
  if (offer.valueType === "percent") return `${offer.value}% OFF`
  if (offer.valueType === "fixed" && offer.value > 0) {
    return `৳${offer.value / 100} OFF`
  }
  if (offer.valueType === "freebie") return "FREE"
  return null
}

/** Offer / combo slider (spec §13) — 16:9 visuals with a brand badge. */
export function OffersSlider() {
  const offers = useStorefrontOffers()
  const rows = (offers.data ?? []).slice(0, 6)
  if (rows.length === 0) return null

  function apply(offer: StorefrontOffer) {
    if (!offer.code) return
    setCartPromo(offer.code)
    toast.success(`✓ ${offer.code} applied at checkout`)
  }

  return (
    <section>
      <SectionHeader title="Offers & Combos" href="/store-8/offers" />
      <div className="-mx-4 mt-3 no-scrollbar flex snap-proximity gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {rows.map((offer) => {
          const badge = badgeFor(offer)
          return (
            <article
              key={offer.id}
              className="w-[270px] shrink-0 snap-start overflow-hidden rounded-[16px] bg-card shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
            >
              <div className="relative">
                <DishImage
                  src={offer.imageUrl}
                  alt={offer.title}
                  className="aspect-video w-full"
                  sizes="270px"
                  rounded="rounded-none"
                />
                {badge && (
                  <span className="absolute top-2.5 left-2.5 rounded-[8px] bg-[var(--brand)] px-2 py-1 text-[12px] font-semibold text-[var(--primary-foreground)]">
                    {badge}
                  </span>
                )}
              </div>
              <div className="space-y-2 p-3.5">
                <h3 className="line-clamp-1 text-[15px] leading-5 font-semibold text-[var(--foreground)]">
                  {offer.title}
                </h3>
                <p className="line-clamp-1 text-[12px] text-[var(--store8-text-secondary)]">
                  {offer.description}
                </p>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  {offer.minOrderMinor != null ? (
                    <span className="text-[12px] text-[var(--store8-text-muted)] tabular-nums">
                      Min ৳{offer.minOrderMinor / 100}
                    </span>
                  ) : (
                    <span />
                  )}
                  {offer.code && offer.valueType !== "freebie" ? (
                    <button
                      type="button"
                      onClick={() => apply(offer)}
                      className="text-[13px] font-semibold text-[var(--brand)]"
                    >
                      Order Now
                    </button>
                  ) : (
                    <Link
                      href="/store-8/menu"
                      className="text-[13px] font-semibold text-[var(--brand)]"
                    >
                      Order Now
                    </Link>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
