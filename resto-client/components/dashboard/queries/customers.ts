/**
 * Customer hooks — list, detail, loyalty (Mock-powered for UI).
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockCustomers } from "@/lib/mock-data"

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

const CUSTOMERS: Customer[] = mockCustomers.map((c) => ({
  id: c.id,
  displayName: c.displayName,
  phone: c.phone,
  phoneVerified: true,
  email: c.email,
  emailVerified: true,
  birthday: "1990-05-15",
  language: "en",
  tags: c.tags,
  status: "active",
  createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
  updatedAt: new Date().toISOString(),
}))

export function useCustomers(filter: {
  q?: string
  status?: "active" | "merged" | "deleted"
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.customers.list(filter),
    queryFn: async (): Promise<CustomerList> => {
      let items = [...CUSTOMERS]
      if (filter.q) {
        const query = filter.q.toLowerCase()
        items = items.filter(
          (c) =>
            c.displayName.toLowerCase().includes(query) ||
            (c.email && c.email.toLowerCase().includes(query)),
        )
      }
      return { items, nextCursor: null }
    },
    refetchInterval: 30_000,
  })
}

export function useCustomerDetail(customerId: string | null) {
  return useQuery({
    queryKey: customerId
      ? qkeys.customers.detail(customerId)
      : qkeys.customers.detail("none"),
    queryFn: async (): Promise<Customer | null> => {
      return CUSTOMERS.find((c) => c.id === customerId) ?? null
    },
    enabled: !!customerId,
  })
}

export function useCustomerLoyalty(customerId: string | null) {
  return useQuery({
    queryKey: customerId
      ? qkeys.customers.loyalty(customerId)
      : qkeys.customers.loyalty("none"),
    queryFn: async (): Promise<LoyaltyAccount> => ({
      id: "loy_1",
      customerId: customerId || "cust_1",
      pointsBalance: 480,
      lifetimePoints: 1250,
      tier: "Platinum Gourmet",
      createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    enabled: !!customerId,
    staleTime: 60_000,
  })
}
