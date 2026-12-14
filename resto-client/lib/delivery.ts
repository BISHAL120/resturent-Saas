/** Pure delivery helpers shared by the guest checkout, tracking and staff views. */

export type DeliveryAddressInput = {
  line1: string
  line2: string
  area: string
  city: string
  postcode: string
  landmark: string
}

export const EMPTY_DELIVERY_ADDRESS: DeliveryAddressInput = {
  line1: "",
  line2: "",
  area: "",
  city: "",
  postcode: "",
  landmark: "",
}

export function isDeliveryAddressComplete(address: DeliveryAddressInput): boolean {
  return Boolean(address.line1.trim() && address.area.trim() && address.city.trim())
}

/** Drop empty optional fields before sending the address to the API. */
export function deliveryAddressPayload(address: DeliveryAddressInput) {
  return {
    line1: address.line1.trim(),
    area: address.area.trim(),
    city: address.city.trim(),
    ...(address.line2.trim() ? { line2: address.line2.trim() } : {}),
    ...(address.postcode.trim() ? { postcode: address.postcode.trim() } : {}),
    ...(address.landmark.trim() ? { landmark: address.landmark.trim() } : {}),
  }
}

export function deliveryStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "pending":
      return "Awaiting courier"
    case "assigned":
      return "Courier assigned"
    case "out_for_delivery":
      return "Out for delivery"
    case "delivered":
      return "Delivered"
    case "failed":
      return "Delivery failed"
    default:
      return "Delivery"
  }
}

export function formatDeliveryAddress(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null
  const address = value as Partial<Record<keyof DeliveryAddressInput, unknown>>
  const parts = [
    address.line1,
    address.line2,
    address.area,
    address.city,
    address.postcode,
  ]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
  return parts.length > 0 ? parts.join(", ") : null
}
