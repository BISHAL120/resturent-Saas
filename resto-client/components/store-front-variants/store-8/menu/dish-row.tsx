"use client"

import Link from "next/link"
import { Minus, Plus } from "lucide-react"
import { toast } from "sonner"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import {
  addItemToCart,
  bumpLineQuantity,
  useCart,
} from "@/lib/storefront/state"
import { cn } from "@/lib/utils"

import { useItemSheet } from "../dish/item-sheet"
import { DietDot, DishImage, Price } from "../common/ui"

function needsCustomization(item: StorefrontMenuItem): boolean {
  return item.addons.length > 0 || item.variants.length > 1
}

/** Menu list row — text left, image right with the add control (spec §14). */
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
    addItemToCart(item, {
      variantId: item.variants.length === 1 ? item.variants[0]?.id : undefined,
    })
    toast.success("✓ Added to cart", { id: "store8-cart" })
  }

  function remove() {
    const line = [...cart.lines]
      .reverse()
      .find((candidate) => candidate.itemId === item.id)
    if (line) bumpLineQuantity(line.lineId, -1)
  }

  return (
    <li className="flex gap-3 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <DietDot diet={item.diet} />
          {item.soldOut && (
            <span className="text-[12px] font-medium text-[var(--store8-danger)]">
              Sold out
            </span>
          )}
        </div>
        <Link
          href={`/store-8/food/${item.slug}`}
          className="mt-1 block text-[15px] leading-5 font-semibold text-[var(--foreground)]"
        >
          {item.name}
        </Link>
        <Price
          price={item.price}
          discountPrice={item.discountPrice}
          className="mt-1"
        />
        <p className="mt-1 line-clamp-2 text-[13px] leading-[18px] text-[var(--store8-text-secondary)]">
          {item.description}
        </p>
      </div>

      <div className="relative mb-3.5 shrink-0">
        <Link href={`/store-8/food/${item.slug}`} aria-label={item.name}>
          <DishImage
            src={item.imageUrl}
            alt={item.name}
            className={cn("h-[104px] w-[104px]", item.soldOut && "opacity-60")}
            sizes="104px"
            rounded="rounded-[14px]"
          />
        </Link>
        <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2">
          {quantity > 0 && !item.soldOut ? (
            <div className="inline-flex h-9 items-center gap-0.5 rounded-full bg-[var(--brand)] px-0.5 text-[var(--primary-foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
              <button
                type="button"
                aria-label={`Remove one ${item.name}`}
                onClick={remove}
                className="grid size-8 place-items-center rounded-full transition-transform active:scale-[0.95]"
              >
                <Minus className="size-3.5" aria-hidden />
              </button>
              <span className="min-w-5 text-center text-[13px] font-bold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label={`Add one ${item.name}`}
                onClick={add}
                className="grid size-8 place-items-center rounded-full transition-transform active:scale-[0.95]"
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={item.soldOut}
              onClick={add}
              aria-label={`Add ${item.name}`}
              className="grid size-9 place-items-center rounded-full bg-[var(--brand)] text-[var(--primary-foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-transform active:scale-[0.95] disabled:opacity-40"
            >
              <Plus className="size-4.5" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </li>
  )
}
