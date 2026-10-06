"use client"

/**
 * Store-7 order store — placed orders live in the client session and are
 * mirrored to localStorage so the current order survives a refresh.
 *
 * Demo-only: status comes from the compressed timeline in
 * `../lib/order-status.ts`; a real deployment reads server order events.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import {
  storefrontPastOrders,
  storefrontRestaurant,
  type FulfilmentMode,
  type PaymentMethod,
  type StorefrontOffer,
  type StorefrontOrder,
} from "@/lib/mock-data/storefront"

import { computeTotals } from "../lib/pricing"
import type { CartLine } from "../lib/types"

const STORAGE_KEY = "store7-orders"

let placedOrders: StorefrontOrder[] = []
let loaded = false

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) placedOrders = JSON.parse(raw) as StorefrontOrder[]
  } catch {
    placedOrders = []
  }
}

function persist() {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(placedOrders))
  } catch {
    // Storage unavailable — session orders still work in memory.
  }
}

function copyOrder(order: StorefrontOrder): StorefrontOrder {
  return {
    ...order,
    customer: order.customer ? { ...order.customer } : undefined,
    lines: order.lines.map((line) => ({
      ...line,
      addonNames: [...line.addonNames],
    })),
  }
}

export function allStorefrontOrders(): StorefrontOrder[] {
  ensureLoaded()
  return [...placedOrders, ...storefrontPastOrders]
}

export function getStorefrontOrder(id: string): StorefrontOrder | null {
  return allStorefrontOrders().find((order) => order.id === id) ?? null
}

export type PlaceOrderInput = {
  lines: CartLine[]
  mode: FulfilmentMode
  tableLabel?: string | null
  address?: string | null
  customer?: { name?: string; phone?: string }
  paymentMethod: PaymentMethod
  promoCode?: string | null
  offer?: StorefrontOffer | null
  scheduledFor?: string | null
}

export function placeStorefrontOrder(input: PlaceOrderInput): StorefrontOrder {
  if (input.lines.length === 0) throw new Error("Your cart is empty")

  const totals = computeTotals({
    lines: input.lines,
    mode: input.mode,
    offer: input.offer,
    config: {
      taxRateBps: storefrontRestaurant.pricing.taxRateBps,
      serviceChargeBps: storefrontRestaurant.pricing.serviceChargeBps,
      deliveryFeeMinor: storefrontRestaurant.delivery.feeMinor,
      freeOverMinor: storefrontRestaurant.delivery.freeOverMinor,
    },
  })

  ensureLoaded()
  const orderId = `ord_s7_${Date.now().toString(36)}`
  const reference = `S7-${
    1000 + storefrontPastOrders.length + placedOrders.length + 1
  }`

  const order: StorefrontOrder = {
    id: orderId,
    publicReference: reference,
    mode: input.mode,
    tableLabel: input.tableLabel ?? undefined,
    placedAt: new Date().toISOString(),
    scheduledFor: input.scheduledFor ?? null,
    deliveryAddress: input.address ?? undefined,
    customer: input.customer,
    lines: input.lines.map((line, index) => ({
      id: `${orderId}_l${index + 1}`,
      itemId: line.itemId,
      slug: line.slug,
      name: line.name,
      imageUrl: line.imageUrl,
      variantName: line.variantName,
      addonNames: [...line.addonNames],
      unitPrice: line.unitPrice,
      quantity: line.quantity,
      notes: line.notes,
      lineTotal: line.unitPrice * line.quantity,
    })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    deliveryFee: totals.deliveryFee,
    total: totals.total,
    promoCode: input.promoCode ?? null,
    paymentMethod: input.paymentMethod,
    rating: null,
  }

  placedOrders.unshift(order)
  persist()
  return copyOrder(order)
}

export function rateStorefrontOrder(id: string, rating: number): void {
  const order = placedOrders.find((o) => o.id === id)
  if (!order) return
  order.rating = rating
  persist()
}

export function useStorefrontOrders() {
  return useQuery({
    queryKey: qkeys.storefront.orders(),
    queryFn: async (): Promise<StorefrontOrder[]> =>
      allStorefrontOrders().map(copyOrder),
    refetchInterval: 10_000,
  })
}

export function useStorefrontOrder(id: string) {
  return useQuery({
    queryKey: qkeys.storefront.order(id),
    queryFn: async (): Promise<StorefrontOrder | null> => {
      const found = getStorefrontOrder(id)
      return found ? copyOrder(found) : null
    },
    refetchInterval: 5_000,
    enabled: !!id,
  })
}

export function usePlaceStorefrontOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: PlaceOrderInput) => placeStorefrontOrder(input),
    onSuccess: (order) => {
      qc.invalidateQueries({ queryKey: qkeys.storefront.orders() })
      qc.invalidateQueries({ queryKey: qkeys.storefront.order(order.id) })
    },
  })
}

export function useRateStorefrontOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { orderId: string; rating: number }) => {
      rateStorefrontOrder(vars.orderId, vars.rating)
    },
    onSuccess: (_result, vars) => {
      qc.invalidateQueries({ queryKey: qkeys.storefront.orders() })
      qc.invalidateQueries({ queryKey: qkeys.storefront.order(vars.orderId) })
    },
  })
}
