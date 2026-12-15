/**
 * Guest food orders are paid manually. Staff collect cash or card at the
 * counter, or on delivery. There is no hosted gateway option at checkout.
 */
export type GuestFulfillmentChannel = "dine_in" | "takeaway" | "delivery"

export const GUEST_PAYMENT_METHODS = ["counter", "cash_on_delivery"] as const

export type GuestPaymentMethod = (typeof GUEST_PAYMENT_METHODS)[number]

export function guestPaymentMethodFor(
  channel: GuestFulfillmentChannel
): GuestPaymentMethod {
  return channel === "delivery" ? "cash_on_delivery" : "counter"
}

export function guestPaymentCopy(channel: GuestFulfillmentChannel): {
  title: string
  description: string
} {
  if (channel === "delivery") {
    return {
      title: "Pay on delivery",
      description:
        "Pay cash or card when your order arrives. Staff collect the payment at the door.",
    }
  }
  return {
    title: "Pay at the counter",
    description:
      "Pay cash or card when you receive your order. Staff collect the payment at the counter.",
  }
}
