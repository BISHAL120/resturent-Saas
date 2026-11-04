"use client"

import { useMutation, useQuery } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

import type {
  GuestMenu,
  GuestOffer,
  GuestQuote,
  PlacedOrder,
  TrackedOrder,
} from "./types"

export const guestKeys = {
  menu: ["guest", "menu"] as const,
  offers: ["guest", "offers"] as const,
  quote: (itemsKey: string, offer: string) => ["guest", "quote", itemsKey, offer] as const,
  order: (reference: string) => ["guest", "order", reference] as const,
}

export function useGuestMenu() {
  return useQuery({
    queryKey: guestKeys.menu,
    queryFn: () => apiFetch<GuestMenu>("/api/v1/storefront/menu"),
    staleTime: 30_000,
  })
}

export function useGuestOffers() {
  return useQuery({
    queryKey: guestKeys.offers,
    queryFn: () => apiFetch<GuestOffer[]>("/api/v1/storefront/offers"),
    staleTime: 30_000,
  })
}

export function useGuestQuote(
  items: Array<{ menuItemId: string; quantity: number }>,
  offerCode: string | null,
  enabled: boolean,
) {
  const itemsKey = items
    .map((item) => item.menuItemId + "x" + item.quantity)
    .join(",")
  return useQuery({
    queryKey: guestKeys.quote(itemsKey, offerCode ?? ""),
    queryFn: () =>
      apiFetch<GuestQuote>("/api/v1/storefront/quote", {
        method: "POST",
        json: {
          items,
          ...(offerCode ? { offerCode } : {}),
        },
      }),
    enabled: enabled && items.length > 0,
    staleTime: 15_000,
  })
}

export function usePlaceOrder() {
  return useMutation({
    mutationFn: (input: {
      items: Array<{ menuItemId: string; quantity: number }>
      tableId?: string
      offerCode?: string
      guestName?: string
      guestPhone?: string
      idempotencyKey: string
    }) => {
      const { idempotencyKey, ...body } = input
      return apiFetch<PlacedOrder>("/api/v1/storefront/orders", {
        method: "POST",
        headers: { "idempotency-key": idempotencyKey },
        json: body,
      })
    },
  })
}

export function useTrackedOrder(reference: string, token: string | null) {
  return useQuery({
    queryKey: guestKeys.order(reference),
    queryFn: () =>
      apiFetch<TrackedOrder>("/api/v1/storefront/orders/" + reference, {
        headers: { "x-order-token": token ?? "" },
      }),
    enabled: Boolean(reference && token),
    refetchInterval: 15_000,
    staleTime: 0,
  })
}

export function useCallWaiter(reference: string, token: string | null) {
  return useMutation({
    mutationFn: (input: { type: "water" | "bill" | "assistance" | "cutlery"; note?: string }) =>
      apiFetch(
        "/api/v1/storefront/orders/" + reference + "/service-requests",
        {
          method: "POST",
          headers: { "x-order-token": token ?? "" },
          json: input,
        },
      ),
  })
}
