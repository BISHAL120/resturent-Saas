/**
 * Customer hooks — list, detail, loyalty.
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type Customer = {
  id: string
  displayName: string
  phone: string | null
  phoneVerified: boolean
  email: string | null
  emailVerified: boolean
  birthday: string | null
  language: string | null
  tags: string[]
  status: "active" | "merged" | "deleted"
  createdAt: string
  updatedAt: string
}

export type CustomerList = { items: Customer[]; nextCursor: string | null }

export type LoyaltyAccount = {
  id: string
  customerId: string
  pointsBalance: number
  lifetimePoints: number
  tier: string
  createdAt: string
  updatedAt: string
}

export function useCustomers(filter: {
  q?: string
  status?: "active" | "merged" | "deleted"
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.customers.list(filter),
    queryFn: () =>
      api.get<CustomerList>("/api/customers", {
        query: { q: filter.q, status: filter.status, limit: filter.limit ?? 50 },
      }),
    refetchInterval: 30_000,
  })
}

export function useCustomerDetail(customerId: string | null) {
  return useQuery({
    queryKey: customerId
      ? qkeys.customers.detail(customerId)
      : qkeys.customers.detail("none"),
    queryFn: () => api.get<Customer>(`/api/customers/${customerId}`),
    enabled: !!customerId,
    refetchInterval: 30_000,
  })
}

export function useCustomerLoyalty(customerId: string | null) {
  return useQuery({
    queryKey: customerId
      ? qkeys.customers.loyalty(customerId)
      : qkeys.customers.loyalty("none"),
    queryFn: () =>
      api.get<LoyaltyAccount>(`/api/loyalty/accounts/${customerId}`),
    enabled: !!customerId,
    staleTime: 60_000,
  })
}
