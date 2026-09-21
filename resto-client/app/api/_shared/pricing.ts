/**
 * Server-side pricing engine shared between checkout preview and order submit.
 *
 * All money is in minor units (cents). Branch tax + service charge are stored
 * as basis points (bps): 8% tax = 800 bps, 10% service = 1000 bps.
 *
 * The pricing is intentionally simple — no tax-by-category overrides yet.
 * That will be added when the finance module ships.
 */

export type PricingBreakdown = {
  subtotalMinor: number
  modifierTotalMinor: number
  itemTotalMinor: number
  discountTotalMinor: number
  taxableBaseMinor: number
  taxTotalMinor: number
  serviceChargeTotalMinor: number
  tipTotalMinor: number
  grandTotalMinor: number
  currency: string
}

export type BranchPricing = {
  taxRateBps: number
  serviceChargeBps: number
  currency: string
}

export type CartLineInput = {
  quantity: number
  unitPrice: number
  modifiers: Array<{ priceDelta: number }>
}

/**
 * Compute a canonical pricing breakdown.
 *
 * @param lines cart lines, pre-tax
 * @param branch branch pricing policy
 * @param discountsMinor total discount in minor units (already-applied invoice-level)
 * @param tipMinor optional tip in minor units
 */
export function priceCart(
  lines: CartLineInput[],
  branch: BranchPricing,
  discountsMinor = 0,
  tipMinor = 0,
): PricingBreakdown {
  let subtotalMinor = 0
  let modifierTotalMinor = 0
  for (const ln of lines) {
    subtotalMinor += ln.unitPrice * ln.quantity
    for (const m of ln.modifiers) modifierTotalMinor += m.priceDelta * ln.quantity
  }

  const itemTotalMinor = subtotalMinor + modifierTotalMinor
  const taxableBaseMinor = Math.max(0, itemTotalMinor - discountsMinor)
  const taxTotalMinor = Math.floor((taxableBaseMinor * branch.taxRateBps) / 10_000)
  const serviceChargeBaseMinor = taxableBaseMinor + taxTotalMinor
  const serviceChargeTotalMinor = Math.floor(
    (serviceChargeBaseMinor * branch.serviceChargeBps) / 10_000,
  )
  const grandTotalMinor =
    taxableBaseMinor + taxTotalMinor + serviceChargeTotalMinor + tipMinor

  return {
    subtotalMinor,
    modifierTotalMinor,
    itemTotalMinor,
    discountTotalMinor: discountsMinor,
    taxableBaseMinor,
    taxTotalMinor,
    serviceChargeTotalMinor,
    tipTotalMinor: tipMinor,
    grandTotalMinor,
    currency: branch.currency,
  }
}

export function publicOrderRef(): string {
  // e.g. "ORD-9F3K2A"
  const code = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `ORD-${code}`
}