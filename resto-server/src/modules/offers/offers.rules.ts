/**
 * Pure offer rules: eligibility and discount amount.
 */
export type OfferType = "percent" | "fixed"

export type OfferShape = {
  type: OfferType
  value: number
  minOrderMinor: number
  startsAt: Date | null
  endsAt: Date | null
  active: boolean
  maxRedemptions: number | null
  redemptionCount: number
}

export function discountFor(
  type: OfferType,
  value: number,
  subtotalMinor: number,
): number {
  if (subtotalMinor <= 0) return 0
  if (type === "percent") {
    return Math.min(subtotalMinor, Math.round((subtotalMinor * value) / 100))
  }
  return Math.min(subtotalMinor, value)
}

export function isOfferActive(offer: OfferShape, now = new Date()): boolean {
  if (!offer.active) return false
  if (offer.startsAt && offer.startsAt > now) return false
  if (offer.endsAt && offer.endsAt <= now) return false
  if (
    offer.maxRedemptions !== null &&
    offer.redemptionCount >= offer.maxRedemptions
  ) {
    return false
  }
  return true
}

export function validateOffer(
  offer: OfferShape,
  subtotalMinor: number,
  now = new Date(),
): { ok: true } | { ok: false; reason: string } {
  if (!isOfferActive(offer, now)) {
    return { ok: false, reason: "This offer is not available." }
  }
  if (subtotalMinor < offer.minOrderMinor) {
    return {
      ok: false,
      reason: "This offer needs a minimum order of " + offer.minOrderMinor + " minor units.",
    }
  }
  return { ok: true }
}
