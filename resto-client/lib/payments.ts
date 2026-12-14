/**
 * Pure online-payment helpers shared by checkout and order tracking.
 *
 * The banner/state rules are deliberately independent of React so they can be
 * unit tested without a browser or network access.
 */

export type PaymentProviderId = "uddoktapay" | "paddle" | "manual"

export type OnlinePaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "pending_review"

export type PaymentOptions = {
  onlineEnabled: boolean
  provider: PaymentProviderId | null
  currency: string
}

export type OnlinePaymentAttempt = {
  attemptId: string
  provider: string
  checkoutUrl: string | null
  status: OnlinePaymentStatus
  amountMinor: number
  currency: string
  paidAt: string | null
}

export const PAYMENT_POLL_INTERVAL_MS = 3_000
export const PAYMENT_POLL_MAX_MS = 120_000

export function providerOptionLabel(provider?: string | null): string {
  if (provider === "uddoktapay") return "Pay online (UddoktaPay)"
  if (provider === "paddle") return "Pay by card (Paddle)"
  return "Pay online"
}

export function providerPayLabel(provider?: string | null): string {
  if (provider === "uddoktapay") return "Pay with bKash / Nagad / Rocket"
  if (provider === "paddle") return "Pay by card (Paddle)"
  return "Pay online"
}

export function providerHint(provider?: string | null): string | null {
  if (provider === "uddoktapay") return "bKash, Nagad and Rocket"
  if (provider === "paddle") return "Visa, Mastercard and other cards"
  return null
}

export function isPaymentStatusTerminal(status?: string | null): boolean {
  return status === "paid" || status === "failed" || status === "cancelled"
}

export function shouldPollPayment(input: {
  attemptStatus?: string | null
  startedAt: number
  now: number
  maxMs?: number
}): boolean {
  if (isPaymentStatusTerminal(input.attemptStatus)) return false
  return input.now - input.startedAt < (input.maxMs ?? PAYMENT_POLL_MAX_MS)
}

export type PaymentBannerTone = "success" | "info" | "error" | "none"

export type PaymentBanner = {
  tone: PaymentBannerTone
  title: string
  description: string | null
  canRetry: boolean
  polling: boolean
}

const NO_BANNER: PaymentBanner = {
  tone: "none",
  title: "",
  description: null,
  canRetry: false,
  polling: false,
}

/**
 * Resolve the banner shown after returning from a provider.
 *
 * The query parameter is only a hint: a paid banner requires the order or the
 * verified attempt status to say so. A `?payment=paid` redirect on its own is
 * rendered as "confirming" until the status endpoint agrees.
 */
export function paymentBanner(input: {
  queryParam?: string | null
  orderPaymentStatus?: string | null
  attemptStatus?: string | null
  pollingExpired?: boolean
}): PaymentBanner {
  if (
    input.orderPaymentStatus === "paid" ||
    input.attemptStatus === "paid"
  ) {
    return {
      tone: "success",
      title: "Payment received",
      description: "Thank you — your order is paid and confirmed.",
      canRetry: false,
      polling: false,
    }
  }

  if (
    input.attemptStatus === "failed" ||
    input.attemptStatus === "cancelled" ||
    input.queryParam === "failed"
  ) {
    return {
      tone: "error",
      title: "Payment did not complete",
      description: "No money was taken. You can try paying again.",
      canRetry: true,
      polling: false,
    }
  }

  if (
    input.attemptStatus === "pending" ||
    input.attemptStatus === "pending_review" ||
    input.queryParam === "paid" ||
    input.queryParam === "pending" ||
    input.queryParam === "pending_review"
  ) {
    if (input.pollingExpired) {
      return {
        tone: "info",
        title: "Still confirming payment",
        description:
          "This is taking longer than usual. Refresh this page in a minute to see the latest status.",
        canRetry: false,
        polling: false,
      }
    }
    return {
      tone: "info",
      title: "Confirming payment…",
      description:
        "We are checking with the payment provider. Keep this page open.",
      canRetry: false,
      polling: true,
    }
  }

  return NO_BANNER
}
