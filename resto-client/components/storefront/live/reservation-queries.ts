"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

import type { GuestReservation } from "./types"

export const reservationKeys = {
  guest: (visitorId: string) => ["guest", "reservations", visitorId] as const,
}

export function useGuestReservations(visitorId: string | null) {
  return useQuery({
    queryKey: reservationKeys.guest(visitorId ?? "anonymous"),
    queryFn: () => {
      if (!visitorId) throw new Error("Visitor identity unavailable.")
      return apiFetch<GuestReservation[]>(
        "/api/v1/storefront/reservations?visitorId=" +
          encodeURIComponent(visitorId),
      )
    },
    enabled: Boolean(visitorId),
    staleTime: 0,
  })
}

export function useCreateReservation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      visitorId: string
      guestName: string
      guestPhone: string
      guestEmail?: string
      partySize: number
      reservationAt: string
      note?: string
    }) =>
      apiFetch<GuestReservation>("/api/v1/storefront/reservations", {
        method: "POST",
        json: input,
      }),
    onSuccess: (_data, variables) => {
      void client.invalidateQueries({
        queryKey: reservationKeys.guest(variables.visitorId),
      })
    },
  })
}

export function useCancelGuestReservation(visitorId: string | null) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (reservationId: string) =>
      apiFetch("/api/v1/storefront/reservations/" + reservationId + "/cancel", {
        method: "POST",
        json: { visitorId },
      }),
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: reservationKeys.guest(visitorId ?? "anonymous"),
      })
    },
  })
}
