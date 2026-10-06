/**
 * Store-7 pricing — pure functions, no React. Kept separate so a future
 * server pricing pipeline can replace the inputs without touching views.
 */
import type {
  FulfilmentMode,
  StorefrontMenuItem,
  StorefrontOffer,
} from "@/lib/mock-data/storefront"

import type { CartLine, PriceBreakdown, PromoCheck } from "./types"

export type PricingConfig = {
  taxRateBps: number
  serviceChargeBps: number
  deliveryFeeMinor: number
  freeOverMinor: number
}

export const MAX_LINE_QUANTITY = 20

/** Base price after item-level discount. */
export function effectiveBasePrice(item: StorefrontMenuItem): number {
  return item.discountPrice ?? item.price
}

/** Unit price = discounted base + selected variant/addon deltas. */
export function unitPriceFor(
  item: StorefrontMenuItem,
  variantId?: string,
  addonIds: readonly string[] = []
): number {
  const variantDelta =
    item.variants.find((v) => v.id === variantId)?.priceDelta ?? 0
  const addonDelta = item.addons
    .filter((a) => addonIds.includes(a.id))
    .reduce((sum, a) => sum + a.priceDelta, 0)
  return effectiveBasePrice(item) + variantDelta + addonDelta
}

export function lineTotal(line: CartLine): number {
  return line.unitPrice * line.quantity
}

export function cartSubtotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0)
}

export function discountForOffer(
  subtotal: number,
  offer: StorefrontOffer
): number {
  if (offer.valueType === "percent") {
    const raw = Math.round((subtotal * offer.value) / 100)
    return offer.maxDiscountMinor != null
      ? Math.min(raw, offer.maxDiscountMinor)
      : raw
  }
  if (offer.valueType === "fixed") {
    return Math.min(offer.value, subtotal)
  }
  return 0
}

export function checkPromo(
  code: string,
  subtotal: number,
  offers: readonly StorefrontOffer[]
): PromoCheck {
  const normalized = code.trim().toUpperCase()
  if (!normalized) return { ok: false, reason: "Enter a promo code." }
  const offer = offers.find((o) => o.code === normalized)
  if (!offer) return { ok: false, reason: "That code isn't valid." }
  if (offer.minOrderMinor != null && subtotal < offer.minOrderMinor) {
    const shortfall = offer.minOrderMinor - subtotal
    return {
      ok: false,
      reason: `Add ৳${formatDelta(shortfall)} more to use ${normalized}.`,
    }
  }
  return { ok: true, offer, discount: discountForOffer(subtotal, offer) }
}

export function computeTotals(args: {
  lines: readonly CartLine[]
  mode: FulfilmentMode
  offer?: StorefrontOffer | null
  config: PricingConfig
}): PriceBreakdown {
  const { lines, mode, offer, config } = args
  const subtotal = cartSubtotal(lines)
  const discount =
    offer && offer.valueType !== "freebie"
      ? discountForOffer(subtotal, offer)
      : 0
  const taxable = Math.max(0, subtotal - discount)
  const tax = Math.round((taxable * config.taxRateBps) / 10_000)
  const serviceCharge = Math.round((taxable * config.serviceChargeBps) / 10_000)
  const freeDelivery = mode === "delivery" && subtotal >= config.freeOverMinor
  const deliveryFee =
    mode === "delivery" && !freeDelivery ? config.deliveryFeeMinor : 0
  const total = taxable + tax + serviceCharge + deliveryFee

  return {
    subtotal,
    discount,
    tax,
    deliveryFee,
    serviceCharge,
    total,
    freeDelivery,
  }
}

function formatDelta(minor: number): string {
  return (minor / 100).toLocaleString("en-US", {
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  })
}
