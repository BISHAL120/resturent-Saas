/**
 * Pure order rules: pricing and the state machine. No Prisma, no Next.
 */
import { applyBps } from "@/lib/platform/money"

export type OrderStatus =
  | "draft"
  | "submitted"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled"

export type ItemStatus = "pending" | "preparing" | "ready" | "served" | "cancelled"

export type PricedLineInput = {
  menuItemId: string
  name: string
  station: string
  unitPriceMinor: number
  quantity: number
  notes?: string
}

export type PricedLine = {
  menuItemId: string
  nameSnapshot: string
  station: string
  unitPriceMinor: number
  quantity: number
  lineSubtotalMinor: number
  lineTaxMinor: number
  lineTotalMinor: number
  notes?: string
}

export type OrderTotals = {
  lines: PricedLine[]
  subtotalMinor: number
  taxMinor: number
  serviceChargeMinor: number
  deliveryFeeMinor: number
  totalMinor: number
}

export function priceOrder(
  lines: readonly PricedLineInput[],
  rates: { taxRateBps: number; serviceChargeBps: number },
  discountMinor = 0,
  tipMinor = 0,
  deliveryFeeMinor = 0,
): OrderTotals {
  if (discountMinor < 0 || tipMinor < 0 || deliveryFeeMinor < 0) {
    throw new RangeError("Discount, tip and delivery fee cannot be negative")
  }

  const priced: PricedLine[] = lines.map((line) => {
    const lineSubtotalMinor = line.unitPriceMinor * line.quantity
    const lineTaxMinor = applyBps(lineSubtotalMinor, rates.taxRateBps)
    return {
      menuItemId: line.menuItemId,
      nameSnapshot: line.name,
      station: line.station,
      unitPriceMinor: line.unitPriceMinor,
      quantity: line.quantity,
      notes: line.notes,
      lineSubtotalMinor,
      lineTaxMinor,
      lineTotalMinor: lineSubtotalMinor + lineTaxMinor,
    }
  })

  const subtotalMinor = priced.reduce((sum, line) => sum + line.lineSubtotalMinor, 0)
  const taxMinor = priced.reduce((sum, line) => sum + line.lineTaxMinor, 0)
  const serviceChargeMinor = applyBps(subtotalMinor, rates.serviceChargeBps)
  const totalMinor = Math.max(
    0,
    subtotalMinor +
      taxMinor +
      serviceChargeMinor +
      tipMinor +
      deliveryFeeMinor -
      discountMinor,
  )

  return {
    lines: priced,
    subtotalMinor,
    taxMinor,
    serviceChargeMinor,
    deliveryFeeMinor,
    totalMinor,
  }
}

export function canAccept(status: OrderStatus): boolean {
  return status === "submitted"
}

export function canCancel(status: OrderStatus): boolean {
  return ["submitted", "accepted", "preparing", "ready"].includes(status)
}

export function canStartItem(itemStatus: ItemStatus, orderStatus: OrderStatus): boolean {
  return itemStatus === "pending" && ["accepted", "preparing"].includes(orderStatus)
}

export function canReadyItem(itemStatus: ItemStatus): boolean {
  return itemStatus === "preparing"
}

export function canServeItem(itemStatus: ItemStatus): boolean {
  return itemStatus === "ready"
}

/** Order status implied by its items once every item reached a terminal step. */
export function statusFromItems(
  statuses: readonly ItemStatus[],
): "preparing" | "ready" | "served" | null {
  if (statuses.length === 0) return null
  if (statuses.every((status) => status === "served")) return "served"
  if (statuses.every((status) => status === "ready" || status === "served")) {
    return "ready"
  }
  if (statuses.some((status) => status === "preparing" || status === "ready")) {
    return "preparing"
  }
  return null
}