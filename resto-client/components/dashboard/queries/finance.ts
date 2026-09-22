/**
 * Finance hooks — sales summary, cash drawers, expenses, refunds.
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type SalesSummary = {
  branchId: string
  from: string
  to: string
  orders: {
    count: number
    grossMinor: number
    netMinor: number
    avgMinor: number
  }
  payments: {
    count: number
    capturedMinor: number
    methods: Record<
      string,
      { count: number; totalMinor: number }
    >
  }
  refunds: { count: number; totalMinor: number }
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
}

export function useSalesSummary(filter: {
  branchId?: string
  from?: string
  to?: string
} = {}) {
  return useQuery({
    queryKey: qkeys.finance.sales(filter.branchId, filter.from, filter.to),
    queryFn: () =>
      api.get<SalesSummary>("/api/finance/sales", {
        query: { branchId: filter.branchId, from: filter.from, to: filter.to },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 30_000,
  })
}

export type CashDrawer = {
  id: string
  branchId: string
  staffId: string | null
  openedAt: string
  closedAt: string | null
  openingFloat: number
  expectedTotal: number | null
  actualTotal: number | null
  variance: number | null
  varianceReason: string | null
  status: string
}

export function useCashDrawers(filter: { branchId?: string; status?: string } = {}) {
  return useQuery({
    queryKey: qkeys.finance.cashDrawers(filter.branchId, filter.status),
    queryFn: () =>
      api.get<CashDrawer[]>("/api/finance/cash-drawers", {
        query: { branchId: filter.branchId, status: filter.status },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 30_000,
  })
}

export type Expense = {
  id: string
  branchId: string
  category: string
  vendor: string | null
  description: string
  amount: number
  currency: string
  occurredAt: string
  approvedById: string | null
  status: string
  attachmentUrl: string | null
  createdAt: string
}

export type ExpenseList = { items: Expense[]; nextCursor: string | null }

export function useExpenses(filter: {
  branchId?: string
  status?: string
  category?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.finance.expenses(filter.branchId, filter.status),
    queryFn: () =>
      api.get<ExpenseList>("/api/finance/expenses", {
        query: { branchId: filter.branchId, status: filter.status, category: filter.category, limit: filter.limit ?? 50 },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 30_000,
  })
}

export type Refund = {
  id: string
  paymentId: string
  orderId: string
  amount: number
  reason: string
  status: string
  processedAt: string | null
  createdAt: string
}

export function useRefunds(filter: { branchId?: string } = {}) {
  return useQuery({
    queryKey: qkeys.finance.refunds(filter.branchId),
    queryFn: () =>
      api.get<{ items: Refund[]; nextCursor: string | null }>("/api/finance/refunds", {
        query: { branchId: filter.branchId },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 30_000,
  })
}
