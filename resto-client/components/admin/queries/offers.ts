"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type AdminOffer = {
  id: string
  code: string
  title: string
  description: string | null
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  startsAt: string | null
  endsAt: string | null
  active: boolean
  maxRedemptions: number | null
  redemptionCount: number
}

export const offerKeys = {
  list: ["admin", "offers"] as const,
}

export function useAdminOffers() {
  return useQuery({
    queryKey: offerKeys.list,
    queryFn: () => apiFetch<AdminOffer[]>("/api/v1/admin/offers"),
  })
}

function useInvalidateOffers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: offerKeys.list })
  }
}

export function useCreateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({
    mutationFn: (input: {
      code: string
      title: string
      type: "percent" | "fixed"
      value: number
      minOrderMinor?: number
      endsAt?: string | null
      maxRedemptions?: number | null
      active?: boolean
    }) =>
      apiFetch("/api/v1/admin/offers", { method: "POST", json: input }),
    onSuccess: invalidate,
  })
}

export function useUpdateOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({
    mutationFn: (input: { offerId: string; active?: boolean }) =>
      apiFetch("/api/v1/admin/offers/" + input.offerId, {
        method: "PATCH",
        json: { ...(input.active !== undefined ? { active: input.active } : {}) },
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteOffer() {
  const invalidate = useInvalidateOffers()
  return useMutation({
    mutationFn: (offerId: string) =>
      apiFetch("/api/v1/admin/offers/" + offerId, { method: "DELETE" }),
    onSuccess: invalidate,
  })
}
