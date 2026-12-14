"use client"

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import {
  PAYMENT_POLL_INTERVAL_MS,
  isPaymentStatusTerminal,
} from "@/lib/payments"
import { usePollingInterval } from "@/lib/realtime/store"

import type {
  GuestBranch,
  GuestContact,
  GuestHistoryPage,
  GuestLoyalty,
  GuestMenu,
  GuestOffer,
  GuestProfileSummary,
  GuestQuote,
  GuestReviewSummary,
  OnlinePaymentAttempt,
  PaymentOptions,
  PlacedOrder,
  TrackedOrder,
} from "./types"

export const guestKeys = {
  menu: ["guest", "menu"] as const,
  branch: ["guest", "branch"] as const,
  offers: ["guest", "offers"] as const,
  quote: (
    itemsKey: string,
    offer: string,
    loyalty: boolean,
    channel: string,
  ) => ["guest", "quote", itemsKey, offer, loyalty, channel] as const,
  order: (reference: string) => ["guest", "order", reference] as const,
  profile: (visitorId: string) => ["guest", "profile", visitorId] as const,
  contact: (visitorId: string, token: string | null) =>
    ["guest", "contact", visitorId, token ?? "none"] as const,
  loyalty: (visitorId: string) => ["guest", "loyalty", visitorId] as const,
  reviews: ["guest", "reviews"] as const,
  history: (visitorId: string) => ["guest", "history", visitorId] as const,
  paymentOptions: ["guest", "payment-options"] as const,
  paymentAttempt: (reference: string, attemptId: string) =>
    ["guest", "payment-attempt", reference, attemptId] as const,
}

export function useGuestMenu() {
  return useQuery({
    queryKey: guestKeys.menu,
    queryFn: () => apiFetch<GuestMenu>("/api/v1/storefront/menu"),
    staleTime: 30_000,
  })
}

export function useGuestBranch() {
  return useQuery({
    queryKey: guestKeys.branch,
    queryFn: () => apiFetch<GuestBranch>("/api/v1/storefront/branch"),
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
  redeemLoyalty: boolean,
  enabled: boolean,
  visitorId?: string | null,
  channel?: "dine_in" | "takeaway" | "delivery",
) {
  const itemsKey = items
    .map((item) => item.menuItemId + "x" + item.quantity)
    .join(",")
  return useQuery({
    queryKey: guestKeys.quote(
      itemsKey,
      offerCode ?? "",
      redeemLoyalty,
      channel ?? "default",
    ),
    queryFn: () =>
      apiFetch<GuestQuote>("/api/v1/storefront/quote", {
        method: "POST",
        json: {
          items,
          ...(channel ? { channel } : {}),
          ...(offerCode ? { offerCode } : {}),
          ...(visitorId ? { visitorId } : {}),
          ...(redeemLoyalty ? { redeemLoyalty: true } : {}),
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
      channel: "dine_in" | "takeaway" | "delivery"
      tableId?: string
      offerCode?: string
      redeemLoyalty?: boolean
      visitorId?: string
      guestName?: string
      guestPhone?: string
      guestEmail?: string
      note?: string
      deliveryAddress?: {
        line1: string
        line2?: string
        area: string
        city: string
        postcode?: string
        landmark?: string
      }
      deliveryInstructions?: string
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

export function usePaymentOptions() {
  return useQuery({
    queryKey: guestKeys.paymentOptions,
    queryFn: () =>
      apiFetch<PaymentOptions>("/api/v1/storefront/payment-options"),
    staleTime: 30_000,
  })
}

export function useStartOnlinePayment() {
  return useMutation({
    mutationFn: (input: {
      reference: string
      token: string
      customer?: { name?: string; email?: string; phone?: string }
    }) =>
      apiFetch<OnlinePaymentAttempt>(
        "/api/v1/storefront/orders/" +
          encodeURIComponent(input.reference) +
          "/payments/online",
        {
          method: "POST",
          headers: { "x-order-token": input.token },
          json: input.customer ?? {},
        },
      ),
  })
}

export function useOnlinePaymentStatus(input: {
  reference: string
  token: string | null
  attemptId: string | null
  poll?: boolean
}) {
  return useQuery({
    queryKey: guestKeys.paymentAttempt(
      input.reference,
      input.attemptId ?? "none",
    ),
    queryFn: () =>
      apiFetch<OnlinePaymentAttempt>(
        "/api/v1/storefront/orders/" +
          encodeURIComponent(input.reference) +
          "/payments/online/" +
          encodeURIComponent(input.attemptId ?? ""),
        { headers: { "x-order-token": input.token ?? "" } },
      ),
    enabled: Boolean(input.reference && input.token && input.attemptId),
    refetchInterval: (query) => {
      if (!input.poll) return false
      if (isPaymentStatusTerminal(query.state.data?.status)) return false
      return PAYMENT_POLL_INTERVAL_MS
    },
    staleTime: 0,
  })
}

export function useTrackedOrder(reference: string, token: string | null) {
  const interval = usePollingInterval(15_000, "guest")
  return useQuery({
    queryKey: guestKeys.order(reference),
    queryFn: () =>
      apiFetch<TrackedOrder>("/api/v1/storefront/orders/" + reference, {
        headers: { "x-order-token": token ?? "" },
      }),
    enabled: Boolean(reference && token),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useGuestProfile(visitorId: string | null) {
  return useQuery({
    queryKey: guestKeys.profile(visitorId ?? "anonymous"),
    queryFn: () => {
      if (!visitorId) throw new Error("Visitor identity unavailable.")
      return apiFetch<GuestProfileSummary>(
        "/api/v1/storefront/profile?visitorId=" + encodeURIComponent(visitorId),
      )
    },
    enabled: Boolean(visitorId),
    staleTime: 30_000,
  })
}

export function useAttachContact() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      visitorId: string
      name?: string
      phone?: string
      email?: string
    }) =>
      apiFetch<GuestProfileSummary>("/api/v1/storefront/profile", {
        method: "POST",
        json: input,
      }),
    onSuccess: (data) => {
      client.setQueryData(guestKeys.profile(data.visitorId), data)
    },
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

export function useGuestLoyalty(visitorId: string | null) {
  return useQuery({
    queryKey: guestKeys.loyalty(visitorId ?? "anonymous"),
    queryFn: () => {
      if (!visitorId) throw new Error("Visitor identity unavailable.")
      return apiFetch<GuestLoyalty>(
        "/api/v1/storefront/loyalty?visitorId=" + encodeURIComponent(visitorId),
      )
    },
    enabled: Boolean(visitorId),
    staleTime: 0,
  })
}

export function useGuestReviews(limit = 6) {
  return useQuery({
    queryKey: [...guestKeys.reviews, limit] as const,
    queryFn: () =>
      apiFetch<GuestReviewSummary>("/api/v1/storefront/reviews?limit=" + limit),
    staleTime: 30_000,
  })
}

export function useGuestHistory(visitorId: string | null) {
  return useInfiniteQuery({
    queryKey: guestKeys.history(visitorId ?? "anonymous"),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      if (!visitorId) throw new Error("Visitor identity unavailable.")
      const params = new URLSearchParams({ visitorId, limit: "10" })
      if (pageParam) params.set("cursor", pageParam)
      return apiFetch<GuestHistoryPage>(
        "/api/v1/storefront/orders?" + params.toString(),
      )
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled: Boolean(visitorId),
    staleTime: 0,
  })
}

export function useGuestContact(visitorId: string | null, token: string | null) {
  return useQuery({
    queryKey: guestKeys.contact(visitorId ?? "anonymous", token),
    queryFn: () => {
      if (!visitorId) throw new Error("Visitor identity unavailable.")
      return apiFetch<GuestContact>(
        "/api/v1/storefront/profile/contact?visitorId=" +
          encodeURIComponent(visitorId),
        token ? { headers: { "x-order-token": token } } : {},
      )
    },
    enabled: Boolean(visitorId),
    staleTime: 0,
  })
}

export function useSubmitReview(reference: string, token: string | null) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { rating: number; text?: string }) =>
      apiFetch("/api/v1/storefront/orders/" + reference + "/review", {
        method: "POST",
        headers: { "x-order-token": token ?? "" },
        json: input,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: guestKeys.order(reference) })
      void client.invalidateQueries({ queryKey: guestKeys.reviews })
    },
  })
}
