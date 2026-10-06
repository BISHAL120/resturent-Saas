"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Heart } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { DishThumb, ItemTag, PriceTag, SkeletonBlock } from "../common/ui"
import {
  defaultCustomizerValue,
  DishCustomizer,
  DishMeta,
  type CustomizerValue,
} from "../dish/dish-customizer"
import { DishRail } from "../home/section-rails"
import { formatMoney } from "@/lib/storefront/format"
import { unitPriceFor } from "@/lib/storefront/pricing"
import {
  addItemToCart,
  toggleFavorite,
  useFavorites,
} from "@/lib/storefront/state"
import { useStorefrontCatalog, useStorefrontItem } from "@/components/storefront/queries/storefront"
import { ReviewsSection } from "../reviews/reviews-section"

/** Full dish page — hero, customizer, reviews and related dishes. */
export function DishDetailView({ slug }: { slug: string }) {
  const itemQuery = useStorefrontItem(slug)
  const catalog = useStorefrontCatalog()
  const favorites = useFavorites()

  const data = itemQuery.data ?? null
  const [custom, setCustom] = React.useState<{
    itemId: string
    value: CustomizerValue
  } | null>(null)

  const value =
    data && custom?.itemId === data.id
      ? custom.value
      : data
        ? defaultCustomizerValue(data)
        : null

  const unitPrice =
    data && value ? unitPriceFor(data, value.variantId, value.addonIds) : 0
  const total = unitPrice * (value?.quantity ?? 1)

  const related = React.useMemo(() => {
    if (!data) return []
    return (catalog.data?.items ?? [])
      .filter(
        (candidate) =>
          candidate.id !== data.id &&
          candidate.categoryId === data.categoryId &&
          !candidate.soldOut
      )
      .slice(0, 8)
  }, [catalog.data, data])

  if (itemQuery.isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-56" />
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-48" />
      </div>
    )
  }

  if (!data || !value) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-[14px] font-bold text-[var(--store-ink)]">
          This dish isn&apos;t on the menu anymore.
        </p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/store-7/menu">← Back to menu</Link>
        </Button>
      </div>
    )
  }

  const favorite = favorites.includes(data.id)

  function add() {
    if (!data || !value) return
    addItemToCart(data, {
      variantId: value.variantId,
      addonIds: value.addonIds,
      quantity: value.quantity,
      notes: value.notes,
    })
    toast.success(`${data.name} added to cart`)
  }

  return (
    <div className="space-y-6 pb-24">
      <Link
        href="/store-7/menu"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#fc8019]"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Menu
      </Link>

      <div className="relative h-52 overflow-hidden rounded-3xl sm:h-64">
        <DishThumb
          fluid
          src={data.imageUrl}
          alt={data.name}
          rounded="rounded-none"
          className={cn(
            "h-full w-full",
            data.soldOut && "opacity-60 grayscale"
          )}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {data.tags.map((tag) => (
            <ItemTag key={tag} tag={tag} />
          ))}
          {data.discountPrice != null && (
            <span className="rounded-full bg-[#fc8019] px-2 py-0.5 text-[10px] font-bold text-white">
              Deal
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={
            favorite
              ? `Remove ${data.name} from favourites`
              : `Save ${data.name} to favourites`
          }
          onClick={() => toggleFavorite(data.id)}
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/95 text-[var(--store-ink)] shadow-md backdrop-blur"
        >
          <Heart
            className={cn(
              "size-5",
              favorite && "fill-[#e84a4a] text-[#e84a4a]"
            )}
            aria-hidden
          />
        </button>
        {data.soldOut && (
          <span className="absolute inset-0 grid place-items-center bg-black/35 text-[13px] font-extrabold tracking-[0.08em] text-white uppercase">
            Sold out
          </span>
        )}
      </div>

      <div className="space-y-3">
        <h1 className="text-[24px] leading-tight font-extrabold tracking-tight text-[var(--store-ink)]">
          {data.name}
        </h1>
        <PriceTag price={data.price} discountPrice={data.discountPrice} />
        <DishMeta item={data} />
      </div>

      <DishCustomizer
        item={data}
        value={value}
        onChange={(next) => setCustom({ itemId: data.id, value: next })}
      />

      <ReviewsSection itemId={data.id} title="Dish reviews" />

      <DishRail title="You may also like" items={related} />

      {!data.soldOut && (
        <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store-divider)] bg-card/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-[var(--store-muted)]">
                {value.quantity} × {formatMoney(unitPrice)}
              </div>
              <div className="text-[17px] leading-tight font-extrabold text-[var(--store-ink)] tabular-nums">
                {formatMoney(total)}
              </div>
            </div>
            <Button
              className="h-12 flex-1 rounded-xl text-[13px] font-extrabold tracking-[0.06em] uppercase"
              onClick={add}
            >
              Add to cart
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
