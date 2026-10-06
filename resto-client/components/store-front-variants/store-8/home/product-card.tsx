"use client"

import Link from "next/link"
import { toast } from "sonner"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import {
  addItemToCart,
  bumpLineQuantity,
  useCart,
} from "@/lib/storefront/state"

import { useItemSheet } from "../dish/item-sheet"
import { AddButton, DishImage, PopularPill, Price, Stepper } from "../common/ui"

/** Items with real choices open the customize sheet; simple ones add. */
function needsCustomization(item: StorefrontMenuItem): boolean {
  return item.addons.length > 0 || item.variants.length > 1
}

function toastAdded() {
  toast.success("✓ Added to cart", { id: "store8-cart" })
}

/** Product card (spec §14) — horizontal-rail food card, 176px wide. */
export function ProductCard({ item }: { item: StorefrontMenuItem }) {
  const { openItem } = useItemSheet()
  const cart = useCart()

  const quantity = cart.lines
    .filter((line) => line.itemId === item.id)
    .reduce((sum, line) => sum + line.quantity, 0)

  const popular =
    item.tags.includes("bestseller") || item.tags.includes("popular")

  function add() {
    if (item.soldOut) return
    if (needsCustomization(item)) {
      openItem(item)
      return
    }
    addItemToCart(item, {
      variantId: item.variants.length === 1 ? item.variants[0]?.id : undefined,
    })
    toastAdded()
  }

  function remove() {
    const line = [...cart.lines]
      .reverse()
      .find((candidate) => candidate.itemId === item.id)
    if (line) bumpLineQuantity(line.lineId, -1)
  }

  return (
    <article className="flex w-[176px] shrink-0 snap-start flex-col">
      <Link
        href={`/store-8/food/${item.slug}`}
        className="relative block"
        aria-label={item.name}
      >
        <DishImage
          src={item.imageUrl}
          alt={item.name}
          className="h-[132px] w-full"
          sizes="176px"
        />
        <span className="absolute top-2 left-2 flex gap-1">
          {popular && !item.soldOut && (
            <PopularPill
              label={
                item.tags.includes("bestseller") ? "#1 Bestseller" : "Popular"
              }
              className="bg-white/95 backdrop-blur"
            />
          )}
        </span>
        {item.soldOut && (
          <span className="absolute inset-0 grid place-items-center rounded-[14px] bg-black/40 text-[12px] font-semibold tracking-wide text-white uppercase">
            Sold out
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col pt-2.5">
        <Link
          href={`/store-8/food/${item.slug}`}
          className="line-clamp-2 text-[15px] leading-5 font-semibold text-[var(--foreground)]"
        >
          {item.name}
        </Link>
        <p className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-[var(--store8-text-secondary)]">
          {item.description}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <Price
            price={item.price}
            discountPrice={item.discountPrice}
            size="sm"
          />
          {quantity > 0 && !item.soldOut ? (
            <Stepper
              quantity={quantity}
              onAdd={add}
              onRemove={remove}
              className="scale-90"
            />
          ) : (
            <AddButton
              onClick={add}
              disabled={item.soldOut}
              label={`Add ${item.name}`}
            />
          )}
        </div>
      </div>
    </article>
  )
}
