"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type WaiterTable = {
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

export type WaiterMenuItem = {
  id: string
  categoryId: string
  name: string
  description: string | null
  priceMinor: number
  station: string
  available: boolean
  soldOutUntil: string | null
  position: number
}

export type WaiterCategory = {
  id: string
  name: string
  slug: string
  position: number
  active: boolean
  items: WaiterMenuItem[]
}

export type WaiterOrderItem = {
  id: string
  nameSnapshot: string
  quantity: number
  unitPriceMinor: number
  lineTotalMinor: number
  status: string
  station: string
  notes: string | null
}

export type WaiterOrder = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  tableSessionId: string | null
  totalMinor: number
  currency: string
  placedAt: string
  items: WaiterOrderItem[]
}

export type WaiterOrderPage = {
  items: WaiterOrder[]
  nextCursor: string | null
}

export type OrderPayments = {
  orderId: string
  currency: string
  totalMinor: number
  paidMinor: number
  refundedMinor: number
  balanceMinor: number
  payments: Array<{
    id: string
    type: string
    method: string
    amountMinor: number
    tipMinor: number
    createdAt: string
  }>
}

export const waiterKeys = {
  floor: ["waiter", "floor"] as const,
  table: (tableId: string) => ["waiter", "table", tableId] as const,
  menu: ["waiter", "menu"] as const,
  sessionOrders: (sessionId: string) =>
    ["waiter", "session-orders", sessionId] as const,
  payments: (orderId: string) => ["waiter", "payments", orderId] as const,
}

export function useWaiterFloor() {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: waiterKeys.floor,
    queryFn: () => apiFetch<WaiterTable[]>("/api/v1/waiter/floor"),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useWaiterTable(tableId: string) {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: waiterKeys.table(tableId),
    queryFn: () => apiFetch<WaiterTable>("/api/v1/waiter/tables/" + tableId),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useWaiterMenu() {
  return useQuery({
    queryKey: waiterKeys.menu,
    queryFn: () => apiFetch<WaiterCategory[]>("/api/v1/waiter/menu"),
    staleTime: 60_000,
  })
}

export function useSessionOrders(sessionId: string | null | undefined) {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: waiterKeys.sessionOrders(sessionId ?? "none"),
    queryFn: () =>
      apiFetch<WaiterOrderPage>(
        "/api/v1/waiter/orders?tableSessionId=" + sessionId + "&limit=50",
      ),
    enabled: Boolean(sessionId),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useOrderPayments(orderId: string) {
  const interval = usePollingInterval(15_000)
  return useQuery({
    queryKey: waiterKeys.payments(orderId),
    queryFn: () => apiFetch<OrderPayments>("/api/v1/waiter/orders/" + orderId + "/payments"),
    refetchInterval: interval,
    staleTime: 0,
  })
}

export function useSeatTable(tableId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (guestCount: number) =>
      apiFetch("/api/v1/waiter/tables/" + tableId + "/seat", {
        method: "POST",
        json: { guestCount },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: waiterKeys.floor })
      void queryClient.invalidateQueries({ queryKey: waiterKeys.table(tableId) })
    },
  })
}

export function useCreateOrder(sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items: Array<{ menuItemId: string; quantity: number }>) =>
      apiFetch("/api/v1/waiter/orders", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        json: { tableSessionId: sessionId, items },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: waiterKeys.sessionOrders(sessionId),
      })
    },
  })
}

export function useServeItem(orderId: string, sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (itemId: string) =>
      apiFetch(
        "/api/v1/waiter/orders/" + orderId + "/items/" + itemId + "/serve",
        { method: "POST" },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: waiterKeys.sessionOrders(sessionId),
      })
    },
  })
}

export function useCapturePayment(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { method: "cash" | "card" | "wallet"; amountMinor: number }) =>
      apiFetch("/api/v1/waiter/orders/" + orderId + "/payments", {
        method: "POST",
        headers: { "idempotency-key": crypto.randomUUID() },
        json: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: waiterKeys.payments(orderId) })
      void queryClient.invalidateQueries({ queryKey: ["waiter"] })
    },
  })
}

export function useClearWaiterTable(tableId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch("/api/v1/waiter/tables/" + tableId + "/clear", { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: waiterKeys.floor })
      void queryClient.invalidateQueries({ queryKey: waiterKeys.table(tableId) })
    },
  })
}
