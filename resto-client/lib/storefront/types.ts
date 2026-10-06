/**
 * Shared storefront UI types — shapes owned by the storefront variants.
 * Domain fixtures/types live in `lib/mock-data/storefront.ts`.
 */
import type {
  FulfilmentMode,
  PaymentMethod,
  StorefrontOffer,
} from "@/lib/mock-data/storefront"

export type CartLine = {
  lineId: string
  itemId: string
  slug: string
  name: string
  imageUrl: string
  variantId?: string
  variantName?: string
  addonIds: string[]
  addonNames: string[]
  unitPrice: number
  quantity: number
  notes?: string
}

export type CartState = {
  lines: CartLine[]
  orderNote: string
  promoCode: string | null
}

export type PriceBreakdown = {
  subtotal: number
  discount: number
  tax: number
  deliveryFee: number
  serviceCharge: number
  total: number
  freeDelivery: boolean
}

export type PromoCheck =
  | { ok: true; offer: StorefrontOffer; discount: number }
  | { ok: false; reason: string }

export type GuestProfile = {
  visitorId: string
  name: string
  phone: string
  email: string
}

export type TableContext = {
  tableLabel: string | null
}

export type LoyaltyStored = {
  visitsCompleted: number
  target: number
  lifetimeVisits: number
  pendingVisit: boolean
  /** Order whose completion earns the reserved visit (null when none). */
  reservedOrderId: string | null
  redeemedRewardIds: string[]
}

export type CheckoutDraft = {
  mode: FulfilmentMode
  addressId: string | null
  tableLabel: string | null
  scheduledFor: string | null
  paymentMethod: PaymentMethod
}

export type { FulfilmentMode, PaymentMethod }
