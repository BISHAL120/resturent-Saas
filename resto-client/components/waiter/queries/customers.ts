"use client"

/**
 * Customer profiles for the waiter ordering flow.
 *
 * Mock-only: profiles live in `lib/mock-data` and are created in the client
 * session (reset on reload). Search matches names and phone digits so the
 * waiter can find a guest by either.
 */
import * as React from "react"

import { useQuery } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import { mockCustomers } from "@/lib/mock-data"

export type WaiterCustomer = {
  id: string
  displayName: string
  email: string | null
  phone: string | null
  visitCount: number
  totalSpendMinor: number
  tags: string[]
}

export function digitsOf(value: string): string {
  return value.replace(/\D+/g, "")
}

/** Name substring OR phone-digit substring match (top `limit` results). */
export function matchCustomers(
  customers: readonly WaiterCustomer[],
  term: string,
  limit = 6,
): WaiterCustomer[] {
  const q = term.trim().toLowerCase()
  if (q.length === 0) return []

  const qDigits = digitsOf(q)
  return customers
    .filter((c) => {
      const nameMatch = c.displayName.toLowerCase().includes(q)
      const phoneMatch =
        qDigits.length >= 2 &&
        c.phone != null &&
        digitsOf(c.phone).includes(qDigits)
      return nameMatch || phoneMatch
    })
    .slice(0, limit)
}

export function useCustomers() {
  return useQuery({
    queryKey: qkeys.waiter.customers(),
    queryFn: async (): Promise<WaiterCustomer[]> =>
      mockCustomers.map((c) => ({ ...c })),
    staleTime: Infinity,
  })
}

export function useCustomerSearch(term: string) {
  const query = useCustomers()
  const results = React.useMemo(
    () => matchCustomers(query.data ?? [], term),
    [query.data, term],
  )
  return { ...query, results }
}

let customerSeq = 0

/** Create a mock profile and return it (used while placing an order). */
export function createCustomer(input: {
  name?: string | null
  phone?: string | null
}): WaiterCustomer {
  const customer: WaiterCustomer = {
    id: `cust_w${++customerSeq}`,
    displayName: input.name?.trim() || "Guest",
    email: null,
    phone: input.phone?.trim() || null,
    visitCount: 0,
    totalSpendMinor: 0,
    tags: ["New"],
  }
  ;(mockCustomers as unknown as WaiterCustomer[]).push(customer)
  return customer
}
