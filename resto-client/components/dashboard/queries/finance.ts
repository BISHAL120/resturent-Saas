/**
 * Finance hooks — sales summary, cash drawers, expenses, refunds (Mock-powered for UI).
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockSalesSummary } from "@/lib/mock-data"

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
    queryFn: async (): Promise<SalesSummary> => mockSalesSummary,
    enabled: true,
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
    queryFn: async (): Promise<CashDrawer[]> => [
      {
        id: "cd_1",
        branchId: "branch-main",
        staffId: "emp_1",
        openedAt: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
        closedAt: null,
        openingFloat: 30000,
        expectedTotal: 84000,
        actualTotal: null,
        variance: null,
        varianceReason: null,
        status: "open",
      },
    ],
    enabled: true,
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
    queryFn: async (): Promise<ExpenseList> => ({
      items: [
        {
          id: "exp_1",
          branchId: "branch-main",
          category: "Ingredients",
          vendor: "Golden State Produce",
          description: "Organic microgreens and seasonal vegetables",
          amount: 28400,
          currency: "USD",
          occurredAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
          approvedById: "emp_1",
          status: "approved",
          attachmentUrl: null,
          createdAt: new Date().toISOString(),
        },
        {
          id: "exp_2",
          branchId: "branch-main",
          category: "Linen & Laundry",
          vendor: "Bay Area Commercial Linen",
          description: "Tablecloths and kitchen aprons weekly service",
          amount: 14500,
          currency: "USD",
          occurredAt: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
          approvedById: "emp_1",
          status: "approved",
          attachmentUrl: null,
          createdAt: new Date().toISOString(),
        },
      ],
      nextCursor: null,
    }),
    enabled: true,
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
    queryFn: async (): Promise<{ items: Refund[]; nextCursor: string | null }> => ({
      items: [
        {
          id: "ref_1",
          paymentId: "pay_1",
          orderId: "ord_104",
          amount: 3500,
          reason: "Order modification after guest left table early",
          status: "completed",
          processedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
          createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
        },
      ],
      nextCursor: null,
    }),
    enabled: true,
    refetchInterval: 30_000,
  })
}
