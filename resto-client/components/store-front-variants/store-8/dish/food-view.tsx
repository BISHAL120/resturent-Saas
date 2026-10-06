"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Heart, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/storefront/format"
import { unitPriceFor } from "@/lib/storefront/pricing"
import {
  addItemToCart,
  toggleFavorite,
  useFavorites,
} from "@/lib/storefront/state"
import { useStorefrontItem } from "@/components/storefront/queries/storefront"
import { cn } from "@/lib/utils"

import {
  DietDot,
  DishImage,
  PopularPill,
  RatingBadge,
  Skeleton,
} from "../common/ui"
import { ShareSheet } from "../common/share-sheet"
import {
  defaultOptionsValue,
  OptionsForm,
  type OptionsValue,
} from "./options-form"

/** Food details (spec §23) — big photo, options, sticky add-to-cart. */
export function FoodView({ slug }: { slug: string }) {
  const router = useRouter()
  const itemQuery = useStorefrontItem(slug)
  const favorites = useFavorites()

  const data = itemQuery.data ?? null
  const [custom, setCustom] = React.useState<{
    itemId: string
    value: OptionsValue
  } | null>(null)
  const [shareOpen, setShareOpen] = React.useState(false)

  const value =
    data && custom?.itemId === data.id
      ? custom.value
      : data
        ? defaultOptionsValue(data)
        : null

  const unitPrice =
    data && value ? unitPriceFor(data, value.variantId, value.addonIds) : 0
  const total = unitPrice * (value?.quantity ?? 1)

  if (itemQuery.isLoading) {
    return (
      <div className="space-y-4 pt-3">
        <Skeleton className="h-[300px] w-full rounded-[20px]" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!data || !value) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-[15px] font-semibold text-[var(--foreground)]">
          This dish isn&apos;t on the menu anymore.
        </p>
        <Button
          variant="outline"
          className="rounded-[12px]"
          onClick={() => router.push("/store-8/menu")}
        >
          ← Back to menu
        </Button>
      </div>
    )
  }

  const favorite = favorites.includes(data.id)
  const popular =
    data.tags.includes("bestseller") || data.tags.includes("popular")

  function add() {
    if (!data || !value) return
    addItemToCart(data, {
      variantId: value.variantId,
      addonIds: value.addonIds,
      quantity: value.quantity,
      notes: value.notes,
    })
    toast.success("✓ Added to cart")
  }

  return (
    <div className="pb-32">
      <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
        <DishImage
          src={data.imageUrl}
          alt={data.name}
          className={cn(
            "h-[300px] w-full sm:h-[340px]",
            data.soldOut && "opacity-70"
          )}
          sizes="100vw"
          rounded="rounded-b-[24px]"
          priority
        />
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="absolute top-4 left-4 grid size-10 place-items-center rounded-full bg-white/95 text-[var(--foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.05)] backdrop-blur"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <div className="absolute top-4 right-4 flex gap-2">
          <button
            type="button"
            aria-label="Share"
            onClick={() => setShareOpen(true)}
            className="grid size-10 place-items-center rounded-full bg-white/95 text-[var(--foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.05)] backdrop-blur"
          >
            <Share2 className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={
              favorite
                ? `Remove ${data.name} from favourites`
                : `Save ${data.name} to favourites`
            }
            onClick={() => toggleFavorite(data.id)}
            className="grid size-10 place-items-center rounded-full bg-white/95 text-[var(--foreground)] shadow-[0_1px_3px_rgba(0,0,0,0.05)] backdrop-blur"
          >
            <Heart
              className={cn(
                "size-5",
                favorite && "fill-[var(--brand)] text-[var(--brand)]"
              )}
              aria-hidden
            />
          </button>
        </div>
        {data.soldOut && (
          <span className="absolute inset-x-0 bottom-4 mx-auto w-max rounded-full bg-black/60 px-3 py-1 text-[12px] font-semibold tracking-wide text-white uppercase">
            Sold out
          </span>
        )}
      </div>

      <div className="space-y-4 pt-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <DietDot diet={data.diet} />
            <RatingBadge score={data.rating} count={data.ratingCount} />
            {popular && <PopularPill />}
            <span className="text-[12px] text-[var(--store8-text-muted)]">
              {data.prepMinutes} min
            </span>
          </div>
          <h1 className="mt-2 text-[22px] leading-7 font-bold text-[var(--foreground)]">
            {data.name}
          </h1>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[18px] leading-6 font-bold text-[var(--foreground)] tabular-nums">
              {formatMoney(
                data.discountPrice != null && data.discountPrice < data.price
                  ? data.discountPrice
                  : data.price
              )}
            </span>
            {data.discountPrice != null && data.discountPrice < data.price && (
              <span className="text-[14px] text-[var(--store8-text-muted)] tabular-nums line-through">
                {formatMoney(data.price)}
              </span>
            )}
          </div>
          <p className="mt-2.5 text-[14px] leading-5 text-[var(--store8-text-secondary)]">
            {data.description}
          </p>
          {data.allergens.length > 0 && (
            <p className="mt-1.5 text-[12px] text-[var(--store8-text-muted)]">
              Allergens:{" "}
              {data.allergens
                .map(
                  (allergen) => allergen[0]!.toUpperCase() + allergen.slice(1)
                )
                .join(", ")}
            </p>
          )}
        </div>

        <OptionsForm
          item={data}
          value={value}
          onChange={(update) =>
            setCustom((prev) => ({
              itemId: data.id,
              value: update(
                prev && prev.itemId === data.id
                  ? prev.value
                  : defaultOptionsValue(data)
              ),
            }))
          }
        />
      </div>

      {!data.soldOut && (
        <div className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 border-t border-[var(--store8-border-soft)] bg-card/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-[var(--store8-text-muted)]">
                {value.quantity} × {formatMoney(unitPrice)}
              </div>
              <div className="text-[17px] leading-tight font-bold text-[var(--foreground)] tabular-nums">
                {formatMoney(total)}
              </div>
            </div>
            <Button
              className="h-12 flex-1 rounded-[12px] text-[15px] font-semibold"
              onClick={add}
            >
              Add to Cart
            </Button>
          </div>
        </div>
      )}

      <ShareSheet
        open={shareOpen}
        onOpenChange={setShareOpen}
        title={data.name}
        path={`/store-8/food/${data.slug}`}
      />
    </div>
  )
}
