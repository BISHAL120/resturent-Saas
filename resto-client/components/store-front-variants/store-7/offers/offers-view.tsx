"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { BadgePercent, Copy } from "lucide-react"
import { toast } from "sonner"

import { formatMoney } from "@/lib/storefront/format"
import { setCartPromo } from "@/lib/storefront/state"
import { STORE_CARD } from "../common/ui"
import { DishRail } from "../home/section-rails"
import {
  useStorefrontCatalog,
  useStorefrontOffers,
} from "@/components/storefront/queries/storefront"

/** All promotions plus the combo collection. */
export function OffersView() {
  const offers = useStorefrontOffers()
  const catalog = useStorefrontCatalog()

  const rows = offers.data ?? []
  const combos = (catalog.data?.items ?? []).filter(
    (item) => item.categoryId === "cat_combos" && !item.soldOut
  )

  async function applyOffer(code: string) {
    setCartPromo(code)
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      // Clipboard may be unavailable — applying still works.
    }
    toast.success(`${code} applied — it'll be used at checkout`)
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Offers & combos
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          Apply a code in the cart, or grab a combo built for sharing.
        </p>
      </header>

      <div className="space-y-3">
        {rows.map((offer) => (
          <div key={offer.id} className={STORE_CARD + " overflow-hidden"}>
            <div className="relative h-32 w-full">
              {offer.imageUrl ? (
                <>
                  <Image
                    src={offer.imageUrl}
                    alt=""
                    fill
                    sizes="(max-width: 768px) 100vw, 640px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                </>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-r from-[#fc8019] to-[#e8590c]" />
              )}
              <div className="absolute inset-x-3 bottom-2.5">
                <div className="text-[15px] leading-tight font-extrabold text-white">
                  {offer.title}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 p-3.5">
              <div className="min-w-0">
                <p className="text-[12px] text-[var(--store-muted)]">
                  {offer.description}
                </p>
                {offer.minOrderMinor != null && (
                  <p className="mt-0.5 text-[10px] font-semibold text-[var(--store-muted)]">
                    Min order {formatMoney(offer.minOrderMinor)}
                  </p>
                )}
              </div>
              {offer.code ? (
                <button
                  type="button"
                  onClick={() => applyOffer(offer.code!)}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-[#fc8019] px-3 text-[11px] font-extrabold tracking-wide text-[#e06d0c] uppercase"
                >
                  <BadgePercent className="size-3.5" aria-hidden />
                  {offer.code}
                  <Copy className="size-3" aria-hidden />
                </button>
              ) : (
                <Link
                  href="/store-7/menu"
                  className="shrink-0 text-[11px] font-bold text-[#fc8019]"
                >
                  Order now →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <DishRail
        title="Combo deals"
        items={combos}
        href="/store-7/category/combos"
      />
    </div>
  )
}
