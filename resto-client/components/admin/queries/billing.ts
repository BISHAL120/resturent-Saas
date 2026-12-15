"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

import {
  BILLING_POLL_INTERVAL_MS,
  billingReturnResolved,
} from "../billing-format"

export type BillingInterval = "monthly" | "yearly"
export type BillingCurrency = "BDT" | "USD"

export type BillingPlanPrice = {
  amountMinor: number | null
}

export type BillingPlan = {
  key: string
  name: string
  description: string
  features: string[]
  trialDays: number
  graceDays: number
  prices: Record<BillingInterval, Record<BillingCurrency, BillingPlanPrice>>
}

export type BillingSubscription = {
  id: string
  planKey: string
  interval: BillingInterval
  status: string
  provider: string | null
  providerSubscriptionRef: string | null
  currency: BillingCurrency
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  trialEndsAt: string | null
  graceEndsAt: string | null
  cancelledAt: string | null
}

export type BillingAccess = {
  status: string
  access: "full" | "grace" | "read_only" | "blocked"
  planKey: string | null
  trialEndsAt: string | null
  periodEnd: string | null
  graceEndsAt: string | null
  cancelledAt: string | null
  warning: boolean
}

export type BillingInvoice = {
  id: string
  planKey: string
  interval: BillingInterval
  amountMinor: number
  currency: BillingCurrency
  provider: string | null
  providerRef: string | null
  status: string
  periodStart: string | null
  periodEnd: string | null
  paidAt: string | null
  createdAt: string
}

export type BillingOverview = {
  subscription: BillingSubscription | null
  access: BillingAccess
  invoices: BillingInvoice[]
}

export type BillingCheckout = {
  invoiceId: string
  planKey: string
  interval: BillingInterval
  provider: string
  checkoutUrl: string
  status: string
  amountMinor: number
  currency: BillingCurrency
}

export type BillingCheckoutInput = {
  planKey: string
  interval: BillingInterval
  region?: "BD" | "GLOBAL"
  currency?: BillingCurrency
}

export const billingKeys = {
  plans: ["admin", "billing", "plans"] as const,
  overview: ["admin", "billing", "subscription"] as const,
}

export function useBillingPlans() {
  return useQuery({
    queryKey: billingKeys.plans,
    queryFn: () => apiFetch<BillingPlan[]>("/api/v1/admin/billing/plans"),
    staleTime: 60_000,
  })
}

export function useBillingOverview(input?: { poll?: boolean }) {
  return useQuery({
    queryKey: billingKeys.overview,
    queryFn: () =>
      apiFetch<BillingOverview>("/api/v1/admin/billing/subscription"),
    refetchInterval: (query) => {
      if (!input?.poll) return false
      if (billingReturnResolved(query.state.data)) return false
      return BILLING_POLL_INTERVAL_MS
    },
    staleTime: 0,
  })
}

export function useStartBillingCheckout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BillingCheckoutInput) =>
      apiFetch<BillingCheckout>("/api/v1/admin/billing/checkout", {
        method: "POST",
        json: {
          planKey: input.planKey,
          interval: input.interval,
          ...(input.region ? { region: input.region } : {}),
          ...(input.currency ? { currency: input.currency } : {}),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.overview })
    },
  })
}

export function useCancelBillingSubscription() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<BillingOverview>("/api/v1/admin/billing/cancel", {
        method: "POST",
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(billingKeys.overview, data)
    },
  })
}
