export type GuestMenuItem = {
  id: string
  categoryId: string
  name: string
  description: string | null
  priceMinor: number
  station: string
  available: boolean
  featured: boolean
}

export type GuestCategory = {
  id: string
  name: string
  slug: string
  position: number
  active: boolean
  items: GuestMenuItem[]
}

export type GuestMenu = {
  name: string
  currency: string
  primaryColor: string | null
  categories: GuestCategory[]
}

export type GuestDayHours = { open: string; close: string }

export type GuestOpeningHours = Partial<
  Record<"sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat", GuestDayHours | null>
>

export type GuestOpenStatus = {
  isOpen: boolean
  status: "open" | "closed"
  reason: string
  nextOpenAt: string | null
  today: GuestDayHours | null
}

export type GuestBranch = {
  id: string
  name: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
  logoUrl: string | null
  bannerUrl: string | null
  timezone: string
  currency: string
  openingHours: GuestOpeningHours
  socialLinks: Record<string, string>
  acceptingOrders: boolean
  deliveryEnabled: boolean
  deliveryFeeMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryMinOrderMinor: number
  deliveryEtaMinutes: number | null
  status: GuestOpenStatus
}

export type GuestOffer = {
  id: string
  code: string
  title: string
  type: "percent" | "fixed"
  value: number
  minOrderMinor: number
  endsAt: string | null
}

export type GuestQuote = {
  branchId: string
  currency: string
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  deliveryFeeMinor: number
  totalMinor: number
  deliveryEnabled: boolean
  deliveryMinOrderMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryEtaMinutes: number | null
  meetsDeliveryMinimum: boolean
  discountMinor: number
  loyaltyDiscountMinor: number
  offer: { code: string; title: string } | null
  lines: Array<{
    menuItemId: string
    name: string
    quantity: number
    unitPriceMinor: number
    lineTotalMinor: number
  }>
}

export type GuestOrderItem = {
  id: string
  nameSnapshot: string
  quantity: number
  lineTotalMinor: number
  status: string
}

export type GuestDeliveryAddress = {
  line1: string
  line2?: string
  area: string
  city: string
  postcode?: string
  landmark?: string
}

export type GuestOrder = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  discountMinor: number
  deliveryFeeMinor: number
  totalMinor: number
  currency: string
  placedAt: string
  deliveryAddress: GuestDeliveryAddress | null
  deliveryInstructions: string | null
  deliveryStatus: string | null
  deliveryAssigneeName: string | null
  deliveryAssignedAt: string | null
  deliveryOutForDeliveryAt: string | null
  deliveryDeliveredAt: string | null
  items: GuestOrderItem[]
}

export type PlacedOrder = {
  order: GuestOrder
  trackingToken: string
}

export type TimelineStep = {
  key: string
  at: string | null
  done: boolean
}

export type GuestReview = {
  id: string
  rating: number
  text: string | null
  status: "visible" | "hidden"
  createdAt: string
}

export type TrackedOrder = {
  order: GuestOrder
  tableLabel: string | null
  timeline: TimelineStep[]
  deliveryEtaMinutes: number | null
  review: GuestReview | null
}

export type GuestProfileSummary = {
  visitorId: string
  known: boolean
  displayName: string | null
  visitCount: number
  loyalty: { visits: number; target: number; remaining: number }
  verified: boolean
}

export type GuestLoyalty = {
  visitorId: string
  known: boolean
  stamps: number
  target: number
  rewardsAvailable: number
  canRedeem: boolean
  rewardPercent: number
  lifetimeEarned: number
}

export type GuestReviewSummary = {
  average: number | null
  count: number
  items: Array<{
    id: string
    rating: number
    text: string | null
    createdAt: string
  }>
}

export type GuestHistoryItem = {
  menuItemId: string | null
  name: string
  quantity: number
  lineTotalMinor: number
  currentPriceMinor: number | null
  available: boolean
}

export type GuestHistoryOrder = {
  reference: string
  status: string
  paymentStatus: string
  channel: string
  placedAt: string
  totalMinor: number
  discountMinor: number
  currency: string
  itemCount: number
  items: GuestHistoryItem[]
}

export type GuestHistoryPage = {
  items: GuestHistoryOrder[]
  nextCursor: string | null
  totalOrders: number
}

export type GuestContact = {
  visitorId: string
  unlocked: boolean
  name: string | null
  phone: string | null
  email: string | null
  visitCount: number
}

export type GuestReservation = {
  id: string
  tableLabel: string | null
  partySize: number
  reservationAt: string
  durationMinutes: number
  status: string
  note: string | null
  createdAt: string
}

export type {
  OnlinePaymentAttempt,
  OnlinePaymentStatus,
  PaymentOptions,
  PaymentProviderId,
} from "@/lib/payments"
