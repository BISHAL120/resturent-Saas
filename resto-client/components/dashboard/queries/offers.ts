/**
 * Offer hooks — list, detail, redeem.
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type Offer = {
  id: string
  branchId: string
  code: string | null
  name: string
  description: string | null
  type: string
  valueType: "percentage" | "fixed" | null
  value: number | null
  minSpend: number | null
  applicableMode: "all" | "category" | "item"
  maxRedemptions: number | null
  perCustomerLimit: number | null
  perDayLimit: number | null
  startsAt: string | null
  endsAt: string | null
  combinable: boolean
  priority: number
  status: "draft" | "active" | "paused" | "expired"
  _count?: { rules: number; redemptions: number }
}

export function useOffers(filter: {
  branchId?: string
  status?: "draft" | "active" | "paused" | "expired"
} = {}) {
  return useQuery({
    queryKey: qkeys.offers.list(filter),
    queryFn: () =>
      api.get<Offer[]>("/api/offers", {
        query: { branchId: filter.branchId, status: filter.status },
      }),
    refetchInterval: 30_000,
  })
}

export function useOfferDetail(offerId: string | null) {
  return useQuery({
    queryKey: offerId
      ? qkeys.offers.detail(offerId)
      : qkeys.offers.detail("none"),
    queryFn: () => api.get<Offer>(`/api/offers/${offerId}`),
    enabled: !!offerId,
  })
}

export function useToggleOfferStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      offerId: string
      status: "active" | "paused" | "draft" | "expired"
    }) => {
      return api.patch<Offer>(`/api/offers/${vars.offerId}`, {
        status: vars.status,
      })
    },
    onSuccess: (data, vars) => {
      qc.setQueryData(qkeys.offers.detail(vars.offerId), data)
      qc.invalidateQueries({ queryKey: qkeys.offers.list() })
    },
  })
}

export function useRedeemOffer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      offerId: string
      orderId?: string
      customerId?: string
      visitorId?: string
      discountAmount: number
    }) => {
      return api.post<{ id: string }>(
        `/api/offers/${vars.offerId}/redemptions`,
        {
          orderId: vars.orderId,
          customerId: vars.customerId,
          visitorId: vars.visitorId,
          discountAmount: vars.discountAmount,
        },
      )
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.offers.list() })
      qc.invalidateQueries({ queryKey: qkeys.offers.detail(vars.offerId) })
      qc.invalidateQueries({ queryKey: qkeys.offers.redemptions(vars.offerId) })
    },
  })
}
