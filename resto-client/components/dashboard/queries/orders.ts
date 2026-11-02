/**
 * Orders query hooks — list + detail + transitions (Mocked for Phase 1 UI).
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { qkeys, type FetchInit } from "@/lib/api/client"
import { mockKdsOrders, mockOrders } from "@/lib/mock-data"
import type { DishModifier, MockPayment } from "@/lib/mock-data/waiter"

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
  amountPaidMinor?: number
  paymentRecords?: MockPayment[]
  placedAt: string
  completedAt: string | null
  cancelledAt: string | null
  /** Linked customer profile (set when the waiter captures guest details). */
  customerId?: string | null
  branch?: { id: string; name: string; currency: string }
  _count?: { items: number }
  /** Mock list responses carry line items too; real API returns them on detail only. */
  items?: OrderLineItem[]
}

export type OrderLineItem = {
  id: string
  name: string
  quantity: number
  unitPrice: number
  lineSubtotal: number
  lineTotal: number
  notes?: string | null
  modifiers?: DishModifier[]
  status?: string
  station?: string | null
}

export type OrderList = { items: OrderListItem[]; nextCursor: string | null }

export function useOrdersList(
  filter: {
    branchId?: string
    status?: string
    paymentStatus?: string
    limit?: number
  } = {}
) {
  return useQuery({
    queryKey: qkeys.orders.list(filter),
    queryFn: async (): Promise<OrderList> => {
      let items = [...mockOrders]
      if (filter.status && filter.status !== "all") {
        if (filter.status === "active") {
          items = items.filter((o) =>
            [
              "draft",
              "submitted",
              "accepted",
              "preparing",
              "ready",
              "served",
            ].includes(o.status)
          )
        } else {
          items = items.filter((o) => o.status === filter.status)
        }
      }
      // Copies, not the mutable mock refs — see service-requests.ts for why.
      return {
        items: items.map((o) => {
          const row = o as OrderListItem
          return {
            ...row,
            items: row.items?.map((it) => ({
              ...it,
              modifiers: it.modifiers?.map((m) => ({ ...m })),
            })),
            paymentRecords: row.paymentRecords?.map((p) => ({ ...p })),
          }
        }),
        nextCursor: null,
      }
    },
    enabled: true,
  })
}

export type OrderDetail = Omit<OrderListItem, "items"> & {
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
    /** Per-dish kitchen state from the shared ticket mock. */
    status?: string | null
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
    queryKey: orderId
      ? qkeys.orders.detail(orderId)
      : qkeys.orders.detail("none"),
    queryFn: async (): Promise<OrderDetail | null> => {
      const found = mockOrders.find((o) => o.id === orderId)
      if (!found) return null
      return {
        ...found,
        items: found.items?.map((it) => ({
          ...it,
          station: it.station ?? "Grill",
          modifiers:
            (it as { modifiers?: Array<{ name: string; priceDelta: number }> })
              .modifiers ?? [],
        })) ?? [
          {
            id: "it_1",
            name: "Pan-Seared Sea Bass",
            quantity: 2,
            unitPrice: 3400,
            lineSubtotal: 6800,
            lineTax: 561,
            lineTotal: 7361,
            notes: "Crispy skin, sauce on side",
            station: "Grill",
            modifiers: [],
          },
        ],
        payments: [
          {
            id: "pay_1",
            method: "card",
            status: "captured",
            amount: found.total,
            currency: "USD",
          },
        ],
        transitions: [
          {
            id: "tr_1",
            fromStatus: null,
            toStatus: "submitted",
            actorType: "customer",
            actorId: null,
            reason: null,
            createdAt: found.placedAt,
          },
          {
            id: "tr_2",
            fromStatus: "submitted",
            toStatus: found.status,
            actorType: "staff",
            actorId: "emp_1",
            reason: null,
            createdAt: new Date().toISOString(),
          },
        ],
      } as OrderDetail
    },
    enabled: !!orderId,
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
      const idx = mockOrders.findIndex((o) => o.id === vars.orderId)
      if (idx !== -1) {
        mockOrders[idx].status = vars.toStatus
      }
      // KDS reads its own array — update it too, or the ticket never clears.
      const kds = mockKdsOrders.find((o) => o.orderId === vars.orderId)
      if (kds) {
        kds.status = vars.toStatus
      }
      // Keep line readiness in sync for the waiter's per-dish serving UI.
      if (["accepted", "preparing", "ready"].includes(vars.toStatus)) {
        const order = mockOrders.find((o) => o.id === vars.orderId)
        for (const item of order?.items ?? []) {
          if (item.status !== "served") item.status = vars.toStatus
        }
        for (const item of kds?.items ?? []) {
          if (item.status !== "served") item.status = vars.toStatus
        }
      }
      return {} as OrderDetail
    },
    onSuccess: (data, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.orders.list() })
      qc.invalidateQueries({ queryKey: qkeys.orders.detail(vars.orderId) })
      qc.invalidateQueries({ queryKey: qkeys.kds.list() })
      opts.onSuccess?.()
    },
  })
}

export type { FetchInit }
