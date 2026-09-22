/**
 * Orders query hooks — list + detail + transitions.
 *
 * The list query keys off `branchId` so all order views in the dashboard
 * (Overview, Orders list, KDS) share the same cache.
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, qkeys, type FetchInit } from "@/lib/api/client"

export type OrderListItem = {
  id: string
  publicReference: string
  branchId: string
  status: string
  paymentStatus: string
  orderingMode: string
  tableLabel: string | null
  total: number
  subtotal: number
  taxTotal: number
  tipTotal: number
  placedAt: string
  completedAt: string | null
  cancelledAt: string | null
  branch?: { id: string; name: string; currency: string }
  _count?: { items: number }
}

export type OrderList = { items: OrderListItem[]; nextCursor: string | null }

export function useOrdersList(filter: {
  branchId?: string
  status?: string
  paymentStatus?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.orders.list(filter),
    queryFn: () =>
      api.get<OrderList>("/api/orders", {
        query: { branchId: filter.branchId, status: filter.status, paymentStatus: filter.paymentStatus, limit: filter.limit ?? 50 },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 5_000,
  })
}

export type OrderDetail = OrderListItem & {
  items: Array<{
    id: string
    name: string
    quantity: number
    unitPrice: number
    lineSubtotal: number
    lineTax: number
    lineTotal: number
    notes: string | null
    station: string | null
    modifiers: Array<{ name: string; priceDelta: number }>
  }>
  payments: Array<{
    id: string
    method: string
    status: string
    amount: number
    currency: string
  }>
  transitions: Array<{
    id: string
    fromStatus: string | null
    toStatus: string
    actorType: string
    actorId: string | null
    reason: string | null
    createdAt: string
  }>
}

export function useOrderDetail(orderId: string | null) {
  return useQuery({
    queryKey: orderId ? qkeys.orders.detail(orderId) : qkeys.orders.detail("none"),
    queryFn: () => api.get<OrderDetail>(`/api/orders/${orderId}`),
    enabled: !!orderId,
    refetchInterval: 5_000,
  })
}

export function useTransitionOrder(opts: { onSuccess?: () => void } = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      toStatus: string
      reason?: string
    }) => {
      return api.post<OrderDetail>(`/api/orders/${vars.orderId}/transitions`, {
        toStatus: vars.toStatus,
        reason: vars.reason,
        actorType: "staff",
      })
    },
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.orders.list() })
      qc.invalidateQueries({ queryKey: qkeys.orders.detail(vars.orderId) })
      qc.invalidateQueries({ queryKey: qkeys.kds.list() })
      opts.onSuccess?.()
    },
  })
}

// Re-export for callers that need the typed API surface directly.
export type { FetchInit }
