"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type AdminOrderItem = {
  id: string
  nameSnapshot: string
  quantity: number
  lineTotalMinor: number
  status: string
  station: string
  notes: string | null
}

export type AdminOrder = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  tableSessionId: string | null
  note: string | null
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  tipMinor: number
  discountMinor: number
  deliveryFeeMinor: number
  deliveryAddress: {
    line1: string
    line2?: string
    area: string
    city: string
    postcode?: string
    landmark?: string
  } | null
  deliveryInstructions: string | null
  deliveryStatus: string | null
  deliveryAssigneeName: string | null
  deliveryAssignedAt: string | null
  deliveryOutForDeliveryAt: string | null
  deliveryDeliveredAt: string | null
  totalMinor: number
  currency: string
  placedAt: string
  acceptedAt: string | null
  readyAt: string | null
  servedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  items: AdminOrderItem[]
}

export type AdminOrderPage = {
  items: AdminOrder[]
  nextCursor: string | null
}

export const adminOrderKeys = {
  list: (status: string) => ["admin", "orders", status] as const,
  detail: (orderId: string) => ["admin", "orders", "detail", orderId] as const,
}

export function useAdminOrders(status: string) {
  const interval = usePollingInterval(10_000)
  const params = new URLSearchParams({ limit: "50" })
  if (status !== "all") params.set("status", status)
  return useQuery({
    queryKey: adminOrderKeys.list(status),
    queryFn: () =>
      apiFetch<AdminOrderPage>("/api/v1/admin/orders?" + params.toString()),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useAdminOrder(orderId: string) {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: adminOrderKeys.detail(orderId),
    queryFn: () => apiFetch<AdminOrder>("/api/v1/admin/orders/" + orderId),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useCancelAdminOrder(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) =>
      apiFetch("/api/v1/admin/orders/" + orderId + "/cancel", {
        method: "POST",
        json: { reason },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] })
    },
  })
}
