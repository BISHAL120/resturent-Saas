"use client"

import Link from "next/link"
import { Heart } from "lucide-react"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import {
  DishThumb,
  DietMark,
  ItemTag,
  PriceTag,
  QuantityControl,
  RatingChip,
  STORE_CARD,
} from "../common/ui"
import {
  addItemToCart,
  setLineQuantity,
  toggleFavorite,
  useCart,
  useFavorites,
} from "../lib/storefront-state"
import { useItemSheet } from "./item-sheet"

/** Items with real choices open the sheet; simple ones add straight away. */
export function needsCustomization(item: StorefrontMenuItem): boolean {
  return item.addons.length > 0 || item.variants.length > 1
}

export function quickAdd(item: StorefrontMenuItem): void {
  addItemToCart(item, {
    variantId: item.variants.length === 1 ? item.variants[0]?.id : undefined,
  })
}

/** Vertical dish card used by every horizontal rail. */
export function DishCard({ item }: { item: StorefrontMenuItem }) {
  const { openItem } = useItemSheet()
  const cart = useCart()
  const favorites = useFavorites()

  const favorite = favorites.includes(item.id)
  const quantity = cart.lines
    .filter((line) => line.itemId === item.id)
    .reduce((sum, line) => sum + line.quantity, 0)

  function add() {
    if (item.soldOut) return
    if (needsCustomization(item)) {
      openItem(item)
      return
    }
    quickAdd(item)
  }

  function remove() {
    const line = [...cart.lines]
      .reverse()
      .find((candidate) => candidate.itemId === item.id)
    if (line) setLineQuantity(line.lineId, line.quantity - 1)
  }

  return (
    <article
      className={cn(
        STORE_CARD,
        "relative flex w-[186px] shrink-0 snap-start flex-col overflow-hidden"
      )}
    >
      <Link
        href={`/store-7/food/${item.slug}`}
        className="relative block h-[118px] w-full"
      >
        <DishThumb
          fluid
          src={item.imageUrl}
          alt={item.name}
          rounded="rounded-none"
          className={cn(
            "h-[118px] w-full",
            item.soldOut && "opacity-60 grayscale"
          )}
        />
        <span className="absolute top-2 left-2 flex flex-wrap gap-1">
          {item.tags.slice(0, 1).map((tag) => (
            <ItemTag key={tag} tag={tag} />
          ))}
          {item.discountPrice != null && (
            <span className="rounded-full bg-[#fc8019] px-2 py-0.5 text-[10px] font-bold text-white">
              Deal
            </span>
          )}
        </span>
        {item.soldOut && (
          <span className="absolute inset-0 grid place-items-center bg-black/35 text-[11px] font-extrabold tracking-[0.08em] text-white uppercase">
            Sold out
          </span>
        )}
      </Link>

      <button
        type="button"
        aria-label={
          favorite
            ? `Remove ${item.name} from favourites`
            : `Save ${item.name} to favourites`
        }
        onClick={() => toggleFavorite(item.id)}
        className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-white/90 text-[var(--store-ink)] shadow-sm backdrop-blur"
      >
        <Heart
          className={cn("size-4", favorite && "fill-[#e84a4a] text-[#e84a4a]")}
          aria-hidden
        />
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center gap-1.5">
          <DietMark diet={item.diet} />
          <RatingChip score={item.rating} />
        </div>
        <Link
          href={`/store-7/food/${item.slug}`}
          className="line-clamp-2 text-[13.5px] leading-snug font-bold text-[var(--store-ink)]"
        >
          {item.name}
        </Link>
        <p className="line-clamp-1 text-[11px] text-[var(--store-muted)]">
          {item.description}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <PriceTag
            price={item.price}
            discountPrice={item.discountPrice}
            size="sm"
          />
          <QuantityControl
            quantity={quantity}
            onAdd={add}
            onRemove={remove}
            disabled={item.soldOut}
          />
        </div>
      </div>
    </article>
  )
}
