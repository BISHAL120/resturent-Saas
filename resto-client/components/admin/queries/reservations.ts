"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminReservation = {
  id: string
  tableId: string | null
  tableLabel: string | null
  tableZone: string | null
  partySize: number
  reservationAt: string
  durationMinutes: number
  status: string
  note: string | null
  guestName: string
  guestPhone: string
  guestEmail: string | null
  tableSessionId: string | null
  confirmedAt: string | null
  seatedAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  createdAt: string
}

export const adminReservationKeys = {
  all: ["admin", "reservations"] as const,
  list: (from: string, to: string, status: string) =>
    ["admin", "reservations", from, to, status] as const,
}

export function useAdminReservations(
  range: { from: string; to: string } | null,
  status: string,
) {
  return useQuery({
    queryKey: adminReservationKeys.list(
      range?.from ?? "",
      range?.to ?? "",
      status,
    ),
    queryFn: () => {
      const params = new URLSearchParams()
      if (range) {
        params.set("from", range.from)
        params.set("to", range.to)
      }
      if (status !== "all") params.set("status", status)
      params.set("limit", "200")
      return apiFetch<AdminReservation[]>(
        "/api/v1/admin/reservations?" + params.toString(),
      )
    },
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: adminReservationKeys.all })
    void queryClient.invalidateQueries({ queryKey: ["admin", "tables"] })
  }
}

export function useConfirmReservation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (reservationId: string) =>
      apiFetch("/api/v1/admin/reservations/" + reservationId + "/confirm", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}

export function useSeatReservation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (reservationId: string) =>
      apiFetch("/api/v1/admin/reservations/" + reservationId + "/seat", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}

export function useCancelReservation() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (input: { reservationId: string; reason: string }) =>
      apiFetch("/api/v1/admin/reservations/" + input.reservationId + "/cancel", {
        method: "POST",
        json: { reason: input.reason },
      }),
    onSuccess: invalidate,
  })
}
