"use client"

/**
 * Ticket mutations — the waiter's order operations, simulated against the
 * module-level mock store. Client-session only: a reload resets the floor.
 *
 * Keeps three mock stores in sync so every screen tells the same story:
 *   - `mockOrders`      (ticket + floor totals)
 *   - `mockKdsOrders`   (kitchen display)
 *   - `mockTableSessions` (seating, see lib/mock-data/waiter.ts)
 */
import * as React from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import {
  mockBranch,
  mockCustomers,
  mockKdsOrders,
  mockOrders,
} from "@/lib/mock-data"
import {
  addTableSession,
  balanceFor,
  paidAmountFor,
  type DishModifier,
  type MockPayment,
  linkOrderToSession,
  mockTableSessions,
  removeTableSession,
} from "@/lib/mock-data/waiter"

import { createCustomer } from "./customers"
import { completeTableRequests } from "@/components/dashboard/queries/service-requests"

// ────────────────────────────────────────────────────────────────────────
// Local shapes for the mutable mock store
// ────────────────────────────────────────────────────────────────────────

type MockOrderItem = {
  id: string
  name: string
  quantity: number
  unitPrice: number
  lineSubtotal: number
  lineTax: number
  lineTotal: number
  notes: string | null
  modifiers?: DishModifier[]
  status: string
  station: string
}

type MockOrder = {
  id: string
  publicReference: string
  branchId: string
  status: string
  paymentStatus: string
  amountPaidMinor?: number
  paymentRecords?: MockPayment[]
  orderingMode: string
  tableLabel: string | null
  subtotal: number
  taxTotal: number
  tipTotal: number
  total: number
  placedAt: string
  completedAt: string | null
  cancelledAt: string | null
  customerId?: string | null
  branch: { id: string; name: string; currency: string }
  _count: { items: number }
  items?: MockOrderItem[]
}

type MockKdsItem = {
  id: string
  name: string
  quantity: number
  notes: string | null
  station: string
  status: string
  modifiers: Array<{ name: string; priceDelta: number }>
}

type MockKdsTicket = {
  orderId: string
  publicReference: string
  status: string
  tableLabel: string | null
  placedAt: string
  items: MockKdsItem[]
}

const orders = mockOrders as unknown as MockOrder[]
const kdsTickets = mockKdsOrders as unknown as MockKdsTicket[]

const TAX_RATE = mockBranch.taxRateBps / 10_000

let itemSeq = 0
const nextItemId = () => `item_w${++itemSeq}`

let paymentSeq = 0

export type NewTicketLine = {
  name: string
  quantity: number
  unitPrice: number
  station: string
  notes?: string | null
  modifiers?: DishModifier[]
}

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

function findOrder(orderId: string): MockOrder | undefined {
  return orders.find((o) => o.id === orderId)
}

const CLOSED_STATUSES = ["completed", "cancelled", "rejected"]

function assertOrderOpen(order: MockOrder) {
  if (CLOSED_STATUSES.includes(order.status)) {
    throw new Error("This order is closed")
  }
}

function syncPaymentStatus(order: MockOrder) {
  const paid = paidAmountFor(order)
  order.paymentStatus =
    paid >= order.total && order.total > 0
      ? "paid"
      : paid > 0
        ? "partially_paid"
        : "unpaid"
}

/** Unfinished lines determine the ticket's state, independently of payment. */
function syncServiceStatus(order: MockOrder) {
  const items = order.items ?? []
  const pending = items.filter((it) => it.status !== "served")
  order.status =
    pending.length === 0
      ? "served"
      : pending.some((it) => it.status === "submitted")
        ? "submitted"
        : pending.some((it) => it.status === "accepted")
          ? "accepted"
          : pending.some((it) => it.status === "preparing")
            ? "preparing"
            : "ready"
  const ticket = kdsTickets.find((t) => t.orderId === order.id)
  if (ticket) ticket.status = order.status
}

function recomputeTotals(order: MockOrder) {
  const items = order.items ?? []
  order.subtotal = items.reduce((sum, it) => sum + it.lineSubtotal, 0)
  order.taxTotal = items.reduce((sum, it) => sum + it.lineTax, 0)
  order.total = order.subtotal + order.taxTotal + order.tipTotal
  order._count.items = items.length
  syncPaymentStatus(order)
}

function createDraftOrder(tableLabel: string): MockOrder {
  const order: MockOrder = {
    id: `ord_w${Date.now().toString(36)}`,
    publicReference: `ORD-${8500 + orders.length}`,
    branchId: "branch-main",
    status: "draft",
    paymentStatus: "unpaid",
    amountPaidMinor: 0,
    paymentRecords: [],
    orderingMode: "dine_in",
    tableLabel,
    subtotal: 0,
    taxTotal: 0,
    tipTotal: 0,
    total: 0,
    placedAt: new Date().toISOString(),
    completedAt: null,
    cancelledAt: null,
    branch: {
      id: mockBranch.id,
      name: mockBranch.name,
      currency: mockBranch.currency,
    },
    _count: { items: 0 },
    items: [],
  }
  orders.push(order)
  return order
}

function ensureKdsTicket(order: MockOrder): MockKdsTicket {
  const existing = kdsTickets.find((t) => t.orderId === order.id)
  if (existing) return existing

  const ticket: MockKdsTicket = {
    orderId: order.id,
    publicReference: order.publicReference,
    status: order.status,
    tableLabel: order.tableLabel,
    placedAt: new Date().toISOString(),
    items: [],
  }
  kdsTickets.push(ticket)
  return ticket
}

function appendKdsItems(order: MockOrder, items: readonly MockOrderItem[]) {
  const ticket = ensureKdsTicket(order)
  for (const it of items) {
    const existing = ticket.items.find((k) => k.id === it.id)
    if (existing) {
      existing.quantity = it.quantity
      existing.status = it.status
      existing.notes = it.notes
      existing.modifiers = it.modifiers?.map((m) => ({ ...m })) ?? []
    } else {
      ticket.items.push({
        id: it.id,
        name: it.name,
        quantity: it.quantity,
        notes: it.notes,
        station: it.station,
        status: it.status,
        modifiers: it.modifiers?.map((m) => ({ ...m })) ?? [],
      })
    }
  }
  ticket.status = order.status
}

function useInvalidateTicket() {
  const qc = useQueryClient()
  return React.useCallback(
    (orderId?: string) => {
      qc.invalidateQueries({ queryKey: qkeys.waiter.sessions() })
      qc.invalidateQueries({ queryKey: qkeys.waiter.customers() })
      qc.invalidateQueries({ queryKey: qkeys.orders.list() })
      qc.invalidateQueries({ queryKey: qkeys.kds.list() })
      qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
      if (orderId) {
        qc.invalidateQueries({ queryKey: qkeys.orders.detail(orderId) })
      }
    },
    [qc]
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────

/** Seat a party: opens a session and a fresh draft order. */
export function useSeatTable() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: {
      tableId: string
      tableLabel: string
      guests: number
    }) => {
      const order = createDraftOrder(vars.tableLabel)
      addTableSession({
        tableId: vars.tableId,
        guests: vars.guests,
        seatedAt: new Date().toISOString(),
        orderId: order.id,
      })
      return order.id
    },
    onSuccess: (orderId) => invalidate(orderId),
  })
}

/** Start an order for a table that was seated without one. */
export function useStartOrder() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: { tableId: string; tableLabel: string }) => {
      const order = createDraftOrder(vars.tableLabel)
      linkOrderToSession(vars.tableId, order.id)
      return order.id
    },
    onSuccess: (orderId) => invalidate(orderId),
  })
}

/**
 * Add lines to a ticket. Draft orders keep lines editable; in-flight orders
 * get their new lines marked `submitted` and pushed straight to the KDS.
 */
export function useAddOrderItems() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: { orderId: string; lines: NewTicketLine[] }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      assertOrderOpen(order)

      order.amountPaidMinor = paidAmountFor(order)
      const isDraft = order.status === "draft"
      const items = (order.items ??= [])
      const added: MockOrderItem[] = []

      for (const line of vars.lines) {
        const modifiers = line.modifiers?.map((m) => ({ ...m })) ?? []
        const unitPrice =
          line.unitPrice + modifiers.reduce((sum, m) => sum + m.priceDelta, 0)
        const lineSubtotal = unitPrice * line.quantity
        const lineTax = Math.round(lineSubtotal * TAX_RATE)
        const item: MockOrderItem = {
          id: nextItemId(),
          name: line.name,
          quantity: line.quantity,
          unitPrice,
          lineSubtotal,
          lineTax,
          lineTotal: lineSubtotal + lineTax,
          notes: line.notes?.trim() || null,
          modifiers,
          status: isDraft ? "draft" : "submitted",
          station: line.station,
        }
        items.push(item)
        added.push(item)
      }

      recomputeTotals(order)
      if (!isDraft) {
        syncServiceStatus(order)
        appendKdsItems(order, added)
      }
      return { sentDirectly: !isDraft }
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Change quantity (0 removes) on a draft ticket line. */
export function useUpdateTicketLine() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      itemId: string
      quantity: number
    }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      if (order.status !== "draft")
        throw new Error("Sent orders can't be edited")

      const items = order.items ?? []
      const idx = items.findIndex((it) => it.id === vars.itemId)
      if (idx === -1) return

      if (vars.quantity <= 0) {
        items.splice(idx, 1)
      } else {
        const item = items[idx]
        if (!item) return
        item.quantity = vars.quantity
        item.lineSubtotal = item.unitPrice * vars.quantity
        item.lineTax = Math.round(item.lineSubtotal * TAX_RATE)
        item.lineTotal = item.lineSubtotal + item.lineTax
      }
      recomputeTotals(order)
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Serve one ready dish, or all ready dishes, without touching cooking lines. */
export function useMarkServed() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: { orderId: string; itemId?: string }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      assertOrderOpen(order)
      const ready = (order.items ?? []).filter(
        (it) => it.status === "ready" && (!vars.itemId || it.id === vars.itemId)
      )
      if (ready.length === 0) throw new Error("No ready dishes to serve")
      const servedIds = new Set(ready.map((it) => it.id))
      for (const item of ready) item.status = "served"
      const ticket = kdsTickets.find((t) => t.orderId === order.id)
      for (const item of ticket?.items ?? []) {
        if (servedIds.has(item.id)) item.status = "served"
      }
      syncServiceStatus(order)
      return order.id
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Manual kitchen simulation lets the mock waiter flow run without a backend. */
export function useMarkDishReady() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: { orderId: string; itemId: string }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      assertOrderOpen(order)
      const item = order.items?.find((it) => it.id === vars.itemId)
      if (
        !item ||
        !["submitted", "accepted", "preparing"].includes(item.status)
      ) {
        throw new Error("This dish is not being prepared")
      }
      item.status = "ready"
      const ticket = kdsTickets.find((t) => t.orderId === order.id)
      const kitchenItem = ticket?.items.find((it) => it.id === item.id)
      if (kitchenItem) kitchenItem.status = "ready"
      syncServiceStatus(order)
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

// ────────────────────────────────────────────────────────────────────────
// Place order — the waiter's "floor → table → dishes → place" finish line
// ────────────────────────────────────────────────────────────────────────

/** How the Place Order sheet wants to handle the customer profile. */
export type PlaceOrderCustomer =
  | { mode: "skip" }
  | { mode: "existing"; id: string }
  | { mode: "new"; name?: string | null; phone?: string | null }

function resolveCustomer(
  order: MockOrder,
  customer: PlaceOrderCustomer
): string | null {
  if (customer.mode === "skip") {
    order.customerId = null
    return null
  }
  if (customer.mode === "existing") {
    order.customerId = customer.id
    return mockCustomers.find((c) => c.id === customer.id)?.displayName ?? null
  }
  if (customer.name?.trim() || customer.phone?.trim()) {
    const created = createCustomer({
      name: customer.name,
      phone: customer.phone,
    })
    order.customerId = created.id
    return created.displayName
  }
  // Nothing worth creating — treat as skip.
  order.customerId = null
  return null
}

/**
 * Fire a draft ticket to the kitchen, optionally capturing the party size
 * and linking or creating a customer profile for the guests.
 */
export function usePlaceOrder() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      tableId: string
      guests?: number
      customer: PlaceOrderCustomer
    }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      assertOrderOpen(order)
      const items = order.items ?? []
      if (items.length === 0)
        throw new Error("Add items before placing the order")

      if (vars.guests != null) {
        const session = mockTableSessions.find(
          (s) => s.tableId === vars.tableId
        )
        if (session) session.guests = vars.guests
      }

      const customerName = resolveCustomer(order, vars.customer)

      order.status = "submitted"
      for (const item of items) {
        if (item.status === "draft") item.status = "submitted"
      }
      appendKdsItems(order, items)

      return { orderId: order.id, customerName }
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Change or clear the linked customer after the order was placed. */
export function useSetOrderCustomer() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      tableId: string
      guests?: number
      customer: PlaceOrderCustomer
    }) => {
      const order = findOrder(vars.orderId)
      if (!order) throw new Error("Order not found")
      assertOrderOpen(order)
      if (vars.guests != null) {
        const session = mockTableSessions.find(
          (s) => s.tableId === vars.tableId
        )
        if (session) session.guests = vars.guests
      }
      return { customerName: resolveCustomer(order, vars.customer) }
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Free a table once its ticket is settled (or already closed out). */
export function useClearTable() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: { orderId: string; tableId: string }) => {
      const order = findOrder(vars.orderId)
      const session = mockTableSessions.find((s) => s.tableId === vars.tableId)
      if (!order || session?.orderId !== order.id)
        throw new Error("Table order not found")
      const clearable =
        CLOSED_STATUSES.includes(order.status) ||
        (order.status === "served" && balanceFor(order) === 0)
      if (!clearable) {
        throw new Error(
          "Serve all dishes and settle the balance before clearing"
        )
      }
      if (order.status === "served" || order.status === "completed") {
        order.status = "completed"
        order.completedAt = order.completedAt ?? new Date().toISOString()
      }
      if (order.tableLabel) completeTableRequests(order.tableLabel)
      removeTableSession(vars.tableId)
      const idx = kdsTickets.findIndex((t) => t.orderId === order.id)
      if (idx !== -1) kdsTickets.splice(idx, 1)
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}

/** Record mock payment without completing service or freeing the table. */
export function useMarkPaid() {
  const invalidate = useInvalidateTicket()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      tableId: string
      amountMinor: number
      method: MockPayment["method"]
    }) => {
      const order = findOrder(vars.orderId)
      const session = mockTableSessions.find((s) => s.tableId === vars.tableId)
      if (!order || session?.orderId !== order.id)
        throw new Error("Table order not found")
      if (
        order.status === "draft" ||
        CLOSED_STATUSES.includes(order.status)
      ) {
        throw new Error("This order cannot take payment")
      }
      if (
        !Number.isSafeInteger(vars.amountMinor) ||
        vars.amountMinor <= 0 ||
        vars.amountMinor > balanceFor(order)
      ) {
        throw new Error("Enter an amount within the remaining balance")
      }
      order.amountPaidMinor = paidAmountFor(order) + vars.amountMinor
      ;(order.paymentRecords ??= []).push({
        id: `pay_w${++paymentSeq}`,
        amountMinor: vars.amountMinor,
        method: vars.method,
        createdAt: new Date().toISOString(),
      })
      syncPaymentStatus(order)
      return order.id
    },
    onSuccess: (_result, vars) => invalidate(vars.orderId),
  })
}
