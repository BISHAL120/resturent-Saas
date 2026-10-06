"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { BadgePercent, Clock } from "lucide-react"
import { toast } from "sonner"

import type {
  StorefrontCategory,
  StorefrontMenuItem,
  StorefrontOffer,
} from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { DishCard } from "../dish/dish-card"
import { DishThumb, Rail, SectionHeader, STORE_CARD } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import { setCartPromo, useLocale } from "@/lib/storefront/state"
import { useStorefrontOffers } from "@/components/storefront/queries/storefront"

/** Food categories — circular image rail. */
export function CategoryRail({
  categories,
}: {
  categories: StorefrontCategory[]
}) {
  const { t } = useLocale()
  if (categories.length === 0) return null
  return (
    <section className="space-y-2.5">
      <SectionHeader title={t("home.categories")} href="/store-7/menu" />
      <Rail>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/store-7/category/${category.slug}`}
            className="flex w-[76px] shrink-0 snap-start flex-col items-center gap-1.5"
          >
            <span className="relative size-[72px] overflow-hidden rounded-full border-2 border-card shadow-[0_6px_18px_-10px_rgba(2,6,12,0.35)]">
              <Image
                src={category.imageUrl}
                alt=""
                fill
                sizes="72px"
                className="object-cover"
              />
            </span>
            <span className="text-center text-[11px] leading-tight font-semibold text-[var(--store-ink)]">
              {category.short}
            </span>
          </Link>
        ))}
      </Rail>
    </section>
  )
}

/** Promotions rail — tap a coded offer to copy/apply it. */
export function OffersRail() {
  const offers = useStorefrontOffers()
  const { t } = useLocale()
  const rows = (offers.data ?? []).slice(0, 5)
  if (rows.length === 0) return null

  function applyCode(offer: StorefrontOffer) {
    if (!offer.code) return
    setCartPromo(offer.code)
    toast.success(`${offer.code} saved — apply it at checkout`)
  }

  return (
    <section className="space-y-2.5">
      <SectionHeader title={t("home.offers")} href="/store-7/offers" />
      <Rail>
        {rows.map((offer) => (
          <div
            key={offer.id}
            className={cn(
              STORE_CARD,
              "relative w-[260px] shrink-0 snap-start overflow-hidden"
            )}
          >
            <div className="relative h-[96px] w-full">
              {offer.imageUrl ? (
                <>
                  <Image
                    src={offer.imageUrl}
                    alt=""
                    fill
                    sizes="260px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/55 to-black/10" />
                </>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-r from-[#fc8019] to-[#e8590c]" />
              )}
              <div className="absolute inset-x-3 bottom-2.5">
                <div className="text-[14px] leading-tight font-extrabold text-white">
                  {offer.title}
                </div>
              </div>
            </div>
            <div className="space-y-2 p-3">
              <p className="line-clamp-2 text-[11px] text-[var(--store-muted)]">
                {offer.description}
              </p>
              <div className="flex items-center justify-between gap-2">
                {offer.code ? (
                  <button
                    type="button"
                    onClick={() => applyCode(offer)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-[#fc8019] px-2.5 text-[11px] font-extrabold tracking-wide text-[#e06d0c] uppercase"
                  >
                    <BadgePercent className="size-3.5" aria-hidden />
                    {offer.code}
                  </button>
                ) : (
                  <Link
                    href="/store-7/menu"
                    className="text-[11px] font-bold text-[#fc8019]"
                  >
                    Order combo →
                  </Link>
                )}
                {offer.minOrderMinor != null && (
                  <span className="text-[10px] text-[var(--store-muted)]">
                    Min {formatMoney(offer.minOrderMinor)}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </Rail>
    </section>
  )
}

/** Anonymized live-orders ticker ("Someone ordered …") on a marquee. */
export function TrendingRail({ items }: { items: StorefrontMenuItem[] }) {
  const { t } = useLocale()
  const picks = React.useMemo(
    () => items.filter((item) => !item.soldOut).slice(0, 8),
    [items]
  )
  if (picks.length === 0) return null

  const doubled = [...picks, ...picks]

  return (
    <section className="space-y-2.5 overflow-hidden">
      <SectionHeader title={t("home.trending")} />
      <div className="group relative -mx-4 overflow-hidden">
        <div className="flex w-max animate-[marquee_36s_linear_infinite] gap-2.5 px-4 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
          {doubled.map((item, index) => (
            <div
              key={`${item.id}-${index}`}
              className="flex w-[220px] shrink-0 items-center gap-2.5 rounded-2xl border border-[var(--store-divider)] bg-card p-2.5"
            >
              <DishThumb src={item.imageUrl} alt={item.name} size={40} />
              <div className="min-w-0">
                <div className="truncate text-[12px] font-semibold text-[var(--store-muted)]">
                  Someone ordered
                </div>
                <div className="truncate text-[12.5px] font-bold text-[var(--store-ink)]">
                  {item.name}
                </div>
              </div>
              <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[10px] text-[var(--store-muted)]">
                <Clock className="size-3" aria-hidden />
                {index % 3 === 0 ? "2m" : index % 3 === 1 ? "6m" : "9m"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Horizontal dish rail (best sellers, category sections). */
export function DishRail({
  title,
  href,
  items,
  actionLabel,
}: {
  title: string
  href?: string
  items: StorefrontMenuItem[]
  actionLabel?: string
}) {
  if (items.length === 0) return null
  return (
    <section className="space-y-2.5">
      <SectionHeader title={title} href={href} actionLabel={actionLabel} />
      <Rail>
        {items.map((item) => (
          <DishCard key={item.id} item={item} />
        ))}
      </Rail>
    </section>
  )
}
