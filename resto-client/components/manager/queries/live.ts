"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type ManagerTable = {
  id: string
  label: string
  zone: string
  seats: number
  status: "free" | "occupied" | "reserved" | "cleaning"
  position: number
  session: {
    id: string
    guestCount: number
    openedAt: string
    openedById: string | null
  } | null
}

export type ManagerOrder = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  totalMinor: number
  deliveryFeeMinor: number
  deliveryStatus: string | null
  deliveryAssigneeName: string | null
  currency: string
  placedAt: string
  items: Array<{ id: string; nameSnapshot: string; quantity: number; status: string }>
}

export type ManagerOrderPage = {
  items: ManagerOrder[]
  nextCursor: string | null
}

export type ManagerOrderDetail = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  tableSessionId: string | null
  note: string | null
  totalMinor: number
  currency: string
  placedAt: string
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
  acceptedAt: string | null
  readyAt: string | null
  servedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
  items: Array<{
    id: string
    nameSnapshot: string
    quantity: number
    lineTotalMinor: number
    status: string
    station: string
    notes: string | null
  }>
}

export type ManagerPayment = {
  id: string
  orderId: string
  type: string
  method: string
  amountMinor: number
  tipMinor: number
  status: string
  reference: string
  createdAt: string
}

export type ManagerMenuItem = {
  id: string
  name: string
  priceMinor: number
  station: string
  available: boolean
}

export type ManagerMenuCategory = {
  id: string
  name: string
  active: boolean
  items: ManagerMenuItem[]
}

export const managerKeys = {
  floor: ["manager", "floor"] as const,
  orders: ["manager", "orders"] as const,
  order: (orderId: string) => ["manager", "order", orderId] as const,
  payments: ["manager", "payments"] as const,
  availability: ["manager", "availability"] as const,
  operations: ["manager", "operations"] as const,
  activity: (action: string) => ["manager", "activity", action] as const,
}

export function useManagerFloor() {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: managerKeys.floor,
    queryFn: () => apiFetch<ManagerTable[]>("/api/v1/manager/floor"),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useManagerLiveOrders(status?: string) {
  const interval = usePollingInterval(10_000)
  const query = status && status !== "all" ? "?status=" + status + "&limit=50" : "?limit=50"
  return useQuery({
    queryKey: [...managerKeys.orders, status ?? "all"],
    queryFn: () => apiFetch<ManagerOrderPage>("/api/v1/manager/orders" + query),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useAcceptOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (orderId: string) =>
      apiFetch("/api/v1/manager/orders/" + orderId + "/accept", {
        method: "POST",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.orders })
    },
  })
}

export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { orderId: string; reason: string }) =>
      apiFetch("/api/v1/manager/orders/" + input.orderId + "/cancel", {
        method: "POST",
        json: { reason: input.reason },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.orders })
    },
  })
}

export function useAssignDelivery(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (assigneeName: string) =>
      apiFetch("/api/v1/staff/orders/" + orderId + "/delivery/assign", {
        method: "POST",
        json: { assigneeName },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.orders })
      void queryClient.invalidateQueries({ queryKey: managerKeys.order(orderId) })
    },
  })
}

export function useDispatchDelivery(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch(
        "/api/v1/staff/orders/" + orderId + "/delivery/out-for-delivery",
        { method: "POST" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.orders })
      void queryClient.invalidateQueries({ queryKey: managerKeys.order(orderId) })
    },
  })
}

export function useDeliverOrder(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/staff/orders/" + orderId + "/delivery/delivered", {
        method: "POST",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.orders })
      void queryClient.invalidateQueries({ queryKey: managerKeys.order(orderId) })
    },
  })
}

export function useClearTable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tableId: string) =>
      apiFetch("/api/v1/manager/floor/tables/" + tableId + "/clear", {
        method: "POST",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.floor })
    },
  })
}
export function useManagerOrder(orderId: string) {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: managerKeys.order(orderId),
    queryFn: () => apiFetch<ManagerOrderDetail>("/api/v1/manager/orders/" + orderId),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useManagerPayments() {
  const interval = usePollingInterval(15_000)
  return useQuery({
    queryKey: managerKeys.payments,
    queryFn: () =>
      apiFetch<{ items: ManagerPayment[]; nextCursor: string | null }>(
        "/api/v1/manager/payments?limit=50",
      ),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useManagerAvailability() {
  return useQuery({
    queryKey: managerKeys.availability,
    queryFn: () =>
      apiFetch<ManagerMenuCategory[]>("/api/v1/manager/menu/availability"),
    staleTime: 15_000,
  })
}

export function useSetManagerAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { itemId: string; available: boolean }) =>
      apiFetch("/api/v1/manager/menu/items/" + input.itemId + "/availability", {
        method: "PATCH",
        json: { available: input.available },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.availability })
    },
  })
}
export type ManagerBranch = {
  id: string
  name: string
  timezone: string
  currency: string
  taxRateBps: number
  serviceChargeBps: number
  acceptingOrders: boolean
  etaOverrideMinutes: number | null
  notice: string | null
  noticeUntil: string | null
}

export type ManagerAuditRow = {
  id: string
  actorId: string | null
  actorRole: string
  action: string
  entityType: string
  entityId: string
  requestId: string
  createdAt: string
}

export function useManagerOperations() {
  return useQuery({
    queryKey: managerKeys.operations,
    queryFn: () => apiFetch<ManagerBranch>("/api/v1/manager/operations"),
  })
}

export function useUpdateManagerOperations() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      acceptingOrders?: boolean
      etaOverrideMinutes?: number | null
      notice?: string | null
      noticeUntil?: string | null
    }) =>
      apiFetch("/api/v1/manager/operations", {
        method: "PATCH",
        json: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: managerKeys.operations })
    },
  })
}

export function useManagerActivity(action: string) {
  const interval = usePollingInterval(15_000)
  const params = new URLSearchParams({ limit: "50" })
  if (action) params.set("action", action)
  return useQuery({
    queryKey: managerKeys.activity(action),
    queryFn: () =>
      apiFetch<{ items: ManagerAuditRow[]; nextCursor: string | null }>(
        "/api/v1/manager/activity?" + params.toString(),
      ),
    refetchInterval: interval,
    staleTime: 0,
  })
}
