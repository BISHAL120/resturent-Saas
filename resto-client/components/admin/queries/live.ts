"use client"

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { rangeQuery } from "../report-range"

export type AdminCustomer = {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  notes: string | null
  marketingOptIn: boolean
  totalSpentMinor: number
  visitCount: number
  lastVisitAt: string | null
  createdAt: string
}

export type AdminEmployee = {
  id: string
  name: string
  email: string | null
  phone: string | null
  roleTitle: string
  employmentType: string
  hourlyRateMinor: number | null
  hiredAt: string
  status: string
  createdAt: string
}

export type FinanceSummary = {
  from: string
  to: string
  orders: {
    count: number
    grossMinor: number
    taxMinor: number
    tipMinor: number
    discountMinor: number
  }
  payments: {
    capturedMinor: number
    refundedMinor: number
    netMinor: number
    methods: Array<{ method: string; count: number; totalMinor: number }>
  }
}

export type SalesReport = {
  from: string
  to: string
  days: Array<{ date: string; orders: number; grossMinor: number }>
}

export type MenuReport = {
  from: string
  to: string
  items: Array<{
    menuItemId: string | null
    name: string
    quantity: number
    revenueMinor: number
  }>
}

export const adminKeys = {
  customers: (search: string) => ["admin", "customers", search] as const,
  employees: ["admin", "employees"] as const,
  finance: (query: string) => ["admin", "finance", query] as const,
  sales: (query: string) => ["admin", "sales", query] as const,
  menuReport: (query: string) => ["admin", "menu-report", query] as const,
}

export function useAdminCustomers(search: string) {
  return useInfiniteQuery({
    queryKey: adminKeys.customers(search),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "25" })
      if (search) params.set("q", search)
      if (pageParam) params.set("cursor", pageParam)
      return apiFetch<{ items: AdminCustomer[]; nextCursor: string | null }>(
        "/api/v1/admin/customers?" + params.toString(),
      )
    },
    getNextPageParam: (last) => last.nextCursor,
  })
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      customerId: string
      name?: string
      notes?: string
      marketingOptIn?: boolean
    }) =>
      apiFetch("/api/v1/admin/customers/" + input.customerId, {
        method: "PATCH",
        json: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          ...(input.marketingOptIn !== undefined
            ? { marketingOptIn: input.marketingOptIn }
            : {}),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "customers"] })
    },
  })
}

export function useAdminEmployees() {
  return useQuery({
    queryKey: adminKeys.employees,
    queryFn: () => apiFetch<AdminEmployee[]>("/api/v1/admin/employees"),
  })
}

export function useCreateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      name: string
      roleTitle: string
      employmentType: "full_time" | "part_time" | "contract"
      email?: string
    }) =>
      apiFetch("/api/v1/admin/employees", {
        method: "POST",
        json: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.employees })
    },
  })
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      employeeId: string
      status?: "active" | "inactive"
      roleTitle?: string
    }) =>
      apiFetch("/api/v1/admin/employees/" + input.employeeId, {
        method: "PATCH",
        json: {
          ...(input.status ? { status: input.status } : {}),
          ...(input.roleTitle ? { roleTitle: input.roleTitle } : {}),
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.employees })
    },
  })
}

export function useDeleteEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (employeeId: string) =>
      apiFetch("/api/v1/admin/employees/" + employeeId, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.employees })
    },
  })
}

export function useFinanceSummary(range: { from: string; to: string } | null) {
  const query = range ? rangeQuery(range) : ""
  return useQuery({
    queryKey: adminKeys.finance(query),
    queryFn: () => apiFetch<FinanceSummary>("/api/v1/admin/finance/summary" + query),
    enabled: Boolean(range),
  })
}

export function useSalesReport(range: { from: string; to: string } | null) {
  const query = range ? rangeQuery(range) : ""
  return useQuery({
    queryKey: adminKeys.sales(query),
    queryFn: () => apiFetch<SalesReport>("/api/v1/admin/reports/sales" + query),
    enabled: Boolean(range),
  })
}

export function useMenuReport(range: { from: string; to: string } | null) {
  const query = range ? rangeQuery(range) : ""
  return useQuery({
    queryKey: adminKeys.menuReport(query),
    queryFn: () =>
      apiFetch<MenuReport>("/api/v1/admin/reports/menu-performance" + query),
    enabled: Boolean(range),
  })
}