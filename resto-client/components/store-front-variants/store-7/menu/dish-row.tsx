"use client"

import Link from "next/link"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import {
  DishThumb,
  DietMark,
  ItemTag,
  PriceTag,
  QuantityControl,
  RatingChip,
} from "../common/ui"
import { useItemSheet } from "../dish/item-sheet"
import { needsCustomization, quickAdd } from "../dish/dish-card"
import { setLineQuantity, useCart } from "../lib/storefront-state"

/** Horizontal dish row used by the menu and search lists. */
export function DishRow({ item }: { item: StorefrontMenuItem }) {
  const { openItem } = useItemSheet()
  const cart = useCart()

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
    <li className="flex items-start gap-3 border-b border-dashed border-[var(--store-divider)] py-4 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <DietMark diet={item.diet} />
          <RatingChip score={item.rating} />
          {item.tags.slice(0, 1).map((tag) => (
            <ItemTag key={tag} tag={tag} />
          ))}
          {item.soldOut && <ItemTag tag="soldout" />}
        </div>
        <Link
          href={`/store-7/food/${item.slug}`}
          className="mt-1.5 block text-[15px] leading-snug font-bold text-[var(--store-ink)]"
        >
          {item.name}
        </Link>
        <PriceTag
          price={item.price}
          discountPrice={item.discountPrice}
          className="mt-1"
        />
        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--store-muted)]">
          {item.description}
        </p>
      </div>

      <div className="relative mb-4 shrink-0">
        <DishThumb
          src={item.imageUrl}
          alt={item.name}
          size={104}
          rounded="rounded-2xl"
          className={cn(item.soldOut && "opacity-60 grayscale")}
        />
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
          <QuantityControl
            quantity={quantity}
            onAdd={add}
            onRemove={remove}
            disabled={item.soldOut}
            className="bg-card shadow-[0_4px_12px_rgba(2,6,12,0.12)]"
          />
        </div>
      </div>
    </li>
  )
}
