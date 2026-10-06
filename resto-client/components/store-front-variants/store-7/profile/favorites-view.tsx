"use client"

import * as React from "react"
import Link from "next/link"
import { Heart } from "lucide-react"

import { Button } from "@/components/ui/button"

import { SkeletonBlock } from "../common/ui"
import { useLocale, useFavorites } from "@/lib/storefront/state"
import { useStorefrontCatalog } from "@/components/storefront/queries/storefront"
import { DishRow } from "../menu/dish-row"

/** Saved dishes — hearted from anywhere in the storefront. */
export function FavoritesView() {
  const favorites = useFavorites()
  const catalog = useStorefrontCatalog()
  const { t } = useLocale()

  const items = React.useMemo(
    () =>
      (catalog.data?.items ?? []).filter((item) => favorites.includes(item.id)),
    [catalog.data, favorites]
  )

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          Favourites
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          {items.length} saved dish{items.length === 1 ? "" : "es"}
        </p>
      </header>

      {catalog.isLoading && <SkeletonBlock className="h-24" />}

      {!catalog.isLoading && items.length === 0 && (
        <div className="space-y-3 py-14 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--store-surface)] text-[#e84a4a]">
            <Heart className="size-6" aria-hidden />
          </div>
          <p className="text-[13px] font-semibold text-[var(--store-ink)]">
            {t("empty.favorites")}
          </p>
          <p className="text-[12px] text-[var(--store-muted)]">
            Tap the heart on any dish to keep it here.
          </p>
          <Button asChild className="h-11 rounded-xl px-6">
            <Link href="/store-7/menu">Browse menu</Link>
          </Button>
        </div>
      )}

      {items.length > 0 && (
        <ul>
          {items.map((item) => (
            <DishRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  )
}
