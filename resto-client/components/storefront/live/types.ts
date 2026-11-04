export type GuestMenuItem = {
  id: string
  categoryId: string
  name: string
  description: string | null
  priceMinor: number
  station: string
  available: boolean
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
  totalMinor: number
  discountMinor: number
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

export type GuestOrder = {
  id: string
  publicReference: string
  status: string
  paymentStatus: string
  channel: string
  totalMinor: number
  discountMinor: number
  currency: string
  placedAt: string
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

export type TrackedOrder = {
  order: GuestOrder
  tableLabel: string | null
  timeline: TimelineStep[]
}