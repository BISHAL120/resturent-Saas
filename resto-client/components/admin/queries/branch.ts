"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import type { OpeningHours, SocialLinks } from "@/lib/storefront"
import { rangeQuery } from "../report-range"

export type BranchChannelMix = {
  dine_in: number
  takeaway: number
  delivery: number
}

export type BranchDelta = {
  ordersPct: number | null
  grossPct: number | null
  netPct: number | null
  avgTicketPct: number | null
  cancelledPct: number | null
}

export type BranchMetrics = {
  orders: number
  cancelled: number
  grossMinor: number
  discountMinor: number
  netMinor: number
  avgTicketMinor: number
  channels: BranchChannelMix
}

export type BranchComparisonRow = BranchMetrics & {
  branchId: string
  name: string
  currency: string
  delta: BranchDelta
  topItems: Array<{
    menuItemId: string | null
    name: string
    quantity: number
    revenueMinor: number
  }>
  payments: {
    capturedMinor: number
    refundedMinor: number
    methods: Array<{ method: string; count: number; totalMinor: number }>
  }
}

export type BranchCurrencyTotals = BranchMetrics & {
  currency: string
  delta: BranchDelta
}

export type BranchComparison = {
  from: string
  to: string
  previousFrom: string
  previousTo: string
  mixedCurrency: boolean
  currencies: string[]
  branches: BranchComparisonRow[]
  totals: BranchCurrencyTotals | null
  currencyTotals: BranchCurrencyTotals[]
}

export type BranchProfile = {
  id: string
  name: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
  logoUrl: string | null
  bannerUrl: string | null
  openingHours: OpeningHours
  socialLinks: SocialLinks
  timezone: string
  currency: string
  taxRateBps: number
  serviceChargeBps: number
  acceptingOrders: boolean
  etaOverrideMinutes: number | null
  notice: string | null
  noticeUntil: string | null
}

export type BranchProfileInput = {
  description?: string | null
  address?: string | null
  phone?: string | null
  email?: string | null
  logoUrl?: string | null
  bannerUrl?: string | null
  openingHours?: OpeningHours
  socialLinks?: SocialLinks
  timezone?: string
}

export const branchKeys = {
  list: ["admin", "branches"] as const,
  comparison: (query: string) =>
    ["admin", "branches", "comparison", query] as const,
}

export function useBranches() {
  return useQuery({
    queryKey: branchKeys.list,
    queryFn: () => apiFetch<BranchProfile[]>("/api/v1/admin/branches"),
  })
}

export function useBranchComparison(
  range: { from: string; to: string } | null
) {
  const query = range ? rangeQuery(range) : ""
  return useQuery({
    queryKey: branchKeys.comparison(query),
    queryFn: () =>
      apiFetch<BranchComparison>(
        "/api/v1/admin/reports/branches/comparison" + query
      ),
    enabled: Boolean(range),
  })
}

export function useUpdateBranchProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { branchId: string; profile: BranchProfileInput }) =>
      apiFetch<BranchProfile>("/api/v1/admin/branches/" + input.branchId, {
        method: "PATCH",
        json: input.profile,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: branchKeys.list })
    },
  })
}
