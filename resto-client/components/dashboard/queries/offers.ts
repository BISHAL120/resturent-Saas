/**
 * Offer hooks — list, detail, redeem (Mock-powered for UI).
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockOffers } from "@/lib/mock-data"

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

const OFFERS: Offer[] = mockOffers.map((o) => ({
  id: o.id,
  branchId: "branch-main",
  code: o.code,
  name: o.name,
  description: "Special promotion for dining guests",
  type: "promotional",
  valueType: o.discountPercent ? "percentage" : "fixed",
  value: o.discountPercent ?? 1500,
  minSpend: 5000,
  applicableMode: "all",
  maxRedemptions: 100,
  perCustomerLimit: 1,
  perDayLimit: 20,
  startsAt: "2026-01-01",
  endsAt: "2026-12-31",
  combinable: false,
  priority: 1,
  status: "active",
  _count: { rules: 2, redemptions: 48 },
}))

export function useOffers(filter: {
  branchId?: string
  status?: "draft" | "active" | "paused" | "expired"
} = {}) {
  return useQuery({
    queryKey: qkeys.offers.list(filter),
    queryFn: async (): Promise<Offer[]> => OFFERS,
    refetchInterval: 30_000,
  })
}

export function useOfferDetail(offerId: string | null) {
  return useQuery({
    queryKey: offerId
      ? qkeys.offers.detail(offerId)
      : qkeys.offers.detail("none"),
    queryFn: async (): Promise<Offer | null> => {
      return OFFERS.find((o) => o.id === offerId) ?? null
    },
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
      const o = OFFERS.find((x) => x.id === vars.offerId)
      if (o) o.status = vars.status
      return o as Offer
    },
    onSuccess: (data, vars) => {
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
      return { id: "red_1" }
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.offers.list() })
    },
  })
}
