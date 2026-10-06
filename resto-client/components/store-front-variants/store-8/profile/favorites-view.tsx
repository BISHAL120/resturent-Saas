"use client"

import * as React from "react"
import Link from "next/link"
import { Heart } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useStorefrontCatalog } from "@/components/storefront/queries/storefront"
import { useFavorites } from "@/lib/storefront/state"

import { DishRow } from "../menu/dish-row"
import { EmptyState, Skeleton } from "../common/ui"

/** Saved dishes — hearted from the food page. */
export function FavoritesView() {
  const favorites = useFavorites()
  const catalog = useStorefrontCatalog()

  const items = React.useMemo(
    () =>
      (catalog.data?.items ?? []).filter((item) => favorites.includes(item.id)),
    [catalog.data, favorites]
  )

  return (
    <div className="space-y-4 pt-3">
      <header>
        <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
          Favourites
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--store8-text-secondary)] tabular-nums">
          {items.length} saved dish{items.length === 1 ? "" : "es"}
        </p>
      </header>

      {catalog.isLoading && <Skeleton className="h-24" />}

      {!catalog.isLoading && items.length === 0 && (
        <EmptyState
          icon={<Heart className="size-6" aria-hidden />}
          title="Nothing saved yet"
          description="Tap the heart on any dish to keep it here."
          action={
            <Button
              asChild
              className="h-11 rounded-[12px] px-6 text-[14px] font-semibold"
            >
              <Link href="/store-8/menu">Browse Menu</Link>
            </Button>
          }
        />
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-[var(--store8-border-soft)]">
          {items.map((item) => (
            <DishRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  )
}
