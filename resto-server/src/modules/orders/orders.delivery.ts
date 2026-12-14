/**
 * Pure delivery rules: address validation, fee math and fulfilment guards.
 *
 * The delivery fee is computed from the food subtotal only. It is added after
 * tax and service charge (see `priceOrder`), so it is never taxed or
 * service-charged.
 */
import { z } from "zod"

import { assertMinor } from "@/lib/platform/money"

export const deliveryAddressSchema = z
  .object({
    line1: z.string().trim().min(1, "Street address is required.").max(120),
    line2: z.string().trim().max(120).optional(),
    area: z.string().trim().min(1, "Area is required.").max(80),
    city: z.string().trim().min(1, "City is required.").max(80),
    postcode: z.string().trim().max(20).optional(),
    landmark: z.string().trim().max(120).optional(),
  })
  .strict()

export type DeliveryAddress = z.infer<typeof deliveryAddressSchema>

export type DeliveryConfig = {
  deliveryEnabled: boolean
  deliveryFeeMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryMinOrderMinor: number
  deliveryEtaMinutes: number | null
}

export type DeliveryStatusValue =
  | "pending"
  | "assigned"
  | "out_for_delivery"
  | "delivered"
  | "failed"

export const DELIVERY_STATUSES: readonly DeliveryStatusValue[] = [
  "pending",
  "assigned",
  "out_for_delivery",
  "delivered",
  "failed",
]

/** Fee for a food subtotal. Zero when the free-above threshold is reached. */
export function deliveryFeeFor(
  subtotalMinor: number,
  config: Pick<
    DeliveryConfig,
    "deliveryEnabled" | "deliveryFeeMinor" | "deliveryFreeAboveMinor"
  >,
): number {
  assertMinor(subtotalMinor)
  if (!config.deliveryEnabled) return 0
  const fee = Math.max(0, config.deliveryFeeMinor)
  const freeAbove = config.deliveryFreeAboveMinor
  if (freeAbove !== null && freeAbove >= 0 && subtotalMinor >= freeAbove) {
    return 0
  }
  return fee
}

export function meetsDeliveryMinimum(
  subtotalMinor: number,
  minOrderMinor: number,
): boolean {
  assertMinor(subtotalMinor)
  assertMinor(minOrderMinor)
  return subtotalMinor >= minOrderMinor
}

/** Stored JSON may predate validation; never trust it when rendering. */
export function normalizeDeliveryAddress(value: unknown): DeliveryAddress | null {
  const parsed = deliveryAddressSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/** Couriers can only be assigned before the order leaves the restaurant. */
export function canAssignDelivery(
  orderStatus: string,
  deliveryStatus: DeliveryStatusValue | null,
): boolean {
  if (orderStatus === "cancelled" || orderStatus === "completed") return false
  return (
    deliveryStatus === null ||
    deliveryStatus === "pending" ||
    deliveryStatus === "assigned"
  )
}

/** Dispatch is allowed only for a ready, assigned order. */
export function canDispatchDelivery(
  orderStatus: string,
  deliveryStatus: DeliveryStatusValue | null,
): boolean {
  return orderStatus === "ready" && deliveryStatus === "assigned"
}

/** Delivered requires the order to be out for delivery already. */
export function canCompleteDelivery(
  orderStatus: string,
  deliveryStatus: DeliveryStatusValue | null,
): boolean {
  return (
    orderStatus === "ready" &&
    deliveryStatus === "out_for_delivery"
  )
}
