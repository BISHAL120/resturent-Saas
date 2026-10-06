"use client"

/**
 * Storefront catalog reads — React Query over the shared storefront fixtures.
 * Copies are returned per repo convention so mutations stay visible to
 * structural sharing.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import {
  storefrontCategories,
  storefrontMenuItems,
  storefrontNotifications,
  storefrontOffers,
  storefrontRestaurant,
  storefrontReviews,
  storefrontRewards,
  type StorefrontCategory,
  type StorefrontMenuItem,
  type StorefrontNotification,
  type StorefrontOffer,
  type StorefrontReview,
  type StorefrontReward,
} from "@/lib/mock-data/storefront"

export type StorefrontCatalog = {
  categories: StorefrontCategory[]
  items: StorefrontMenuItem[]
}

function copyItem(item: StorefrontMenuItem): StorefrontMenuItem {
  return {
    ...item,
    tags: [...item.tags],
    allergens: [...item.allergens],
    ingredients: [...item.ingredients],
    variants: item.variants.map((v) => ({ ...v })),
    addons: item.addons.map((a) => ({ ...a })),
  }
}

export function useStorefrontRestaurant() {
  return storefrontRestaurant
}

/** Demo pricing config — branch configuration on the real platform. */
export const STOREFRONT_PRICING = {
  taxRateBps: storefrontRestaurant.pricing.taxRateBps,
  serviceChargeBps: storefrontRestaurant.pricing.serviceChargeBps,
  deliveryFeeMinor: storefrontRestaurant.delivery.feeMinor,
  freeOverMinor: storefrontRestaurant.delivery.freeOverMinor,
}

export function useStorefrontCatalog() {
  return useQuery({
    queryKey: qkeys.storefront.catalog(),
    queryFn: async (): Promise<StorefrontCatalog> => ({
      categories: storefrontCategories.map((c) => ({ ...c })),
      items: storefrontMenuItems.map(copyItem),
    }),
    staleTime: Infinity,
  })
}

export function useStorefrontItem(slug: string) {
  return useQuery({
    queryKey: qkeys.storefront.item(slug),
    queryFn: async (): Promise<StorefrontMenuItem | null> => {
      const found = storefrontMenuItems.find((item) => item.slug === slug)
      return found ? copyItem(found) : null
    },
    staleTime: Infinity,
  })
}

export function useStorefrontOffers() {
  return useQuery({
    queryKey: qkeys.storefront.offers(),
    queryFn: async (): Promise<StorefrontOffer[]> =>
      storefrontOffers.map((offer) => ({ ...offer })),
    staleTime: 5 * 60_000,
  })
}

export function useStorefrontReviews(itemId?: string | null) {
  return useQuery({
    queryKey: qkeys.storefront.reviews(itemId),
    queryFn: async (): Promise<StorefrontReview[]> =>
      storefrontReviews
        .filter((review) => !itemId || review.itemId === itemId)
        .map((review) => ({ ...review })),
    staleTime: Infinity,
  })
}

export function useStorefrontRewards() {
  return useQuery({
    queryKey: qkeys.storefront.rewards(),
    queryFn: async (): Promise<StorefrontReward[]> =>
      storefrontRewards.map((reward) => ({ ...reward })),
    staleTime: Infinity,
  })
}

export function useStorefrontNotifications() {
  return useQuery({
    queryKey: qkeys.storefront.notifications(),
    queryFn: async (): Promise<StorefrontNotification[]> =>
      storefrontNotifications.map((n) => ({ ...n })),
    staleTime: Infinity,
  })
}

let reviewSeq = 0

export function useAddStorefrontReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      itemId: string | null
      author: string
      rating: number
      text: string
    }) => {
      const review: StorefrontReview = {
        id: `rev_w${++reviewSeq}`,
        itemId: input.itemId,
        author: input.author.trim() || "Guest",
        rating: input.rating,
        text: input.text.trim(),
        createdAt: new Date().toISOString(),
      }
      storefrontReviews.unshift(review)
      return { ...review }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkeys.storefront.reviews() })
    },
  })
}

// ────────────────────────────────────────────────────────────────────────
// Search (pure)
// ────────────────────────────────────────────────────────────────────────

export function searchStorefrontItems(
  items: readonly StorefrontMenuItem[],
  term: string
): StorefrontMenuItem[] {
  const query = term.trim().toLowerCase()
  if (!query) return []
  return items.filter(
    (item) =>
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.ingredients.some((i) => i.toLowerCase().includes(query))
  )
}

// ────────────────────────────────────────────────────────────────────────
// Facets (pure, used by home + menu filters)
// ────────────────────────────────────────────────────────────────────────

export type ItemFacets = {
  diet?: "veg" | "nonveg" | null
  popular?: boolean
  offers?: boolean
  available?: boolean
}

export function matchesFacets(
  item: StorefrontMenuItem,
  facets: ItemFacets
): boolean {
  if (facets.diet && item.diet !== facets.diet) return false
  if (
    facets.popular &&
    !item.tags.includes("popular") &&
    !item.tags.includes("bestseller")
  ) {
    return false
  }
  if (facets.offers && item.discountPrice == null) return false
  if (facets.available && item.soldOut) return false
  return true
}
