/**
 * Online payment provider contract.
 *
 * Providers are stateless adapters: the service owns persistence, routing and
 * the paid transition. A provider only talks HTTP and normalises payloads so a
 * new gateway can be added in one file under `providers/`.
 */
export type PaymentProviderId = "uddoktapay" | "paddle" | "manual"

export type PaymentCurrency = "USD" | "BDT"

export type PaymentsConfig = {
  publicBaseUrl: string
  fetch: typeof fetch
  uddoktapay: {
    baseUrl: string
    apiKey: string
    checkoutPath: string
    verifyPath: string
  }
  paddle: {
    apiKey: string
    webhookSecret: string
    environment: "sandbox" | "live"
    apiBase: string
    taxCategory: string
    toleranceSeconds: number
  }
}

export type CheckoutInput = {
  organizationId: string
  orderId: string
  orderReference: string
  attemptId: string
  amountMinor: number
  currency: PaymentCurrency
  customerName?: string | null
  customerEmail?: string | null
  customerPhone?: string | null
  returnUrl: string
  cancelUrl: string
  webhookUrl: string
}

export type CheckoutResult = {
  providerRef?: string
  checkoutUrl: string
}

export type WebhookOutcome = "paid" | "failed" | "cancelled" | "ignored"

export type NormalizedWebhook = {
  eventId: string
  eventType: string
  providerRef: string | null
  customData: {
    orderId?: string
    attemptId?: string
    organizationId?: string
  }
  amountMinor?: number
  currency?: PaymentCurrency
  outcome: WebhookOutcome
  payload: unknown
}

/** Minimal attempt shape a provider needs for verify/refund calls. */
export type ProviderAttempt = {
  id: string
  organizationId: string
  orderId: string
  providerRef: string | null
  amountMinor: number
  currency: PaymentCurrency
  metadata: Record<string, unknown>
}

export type ProviderStatus = {
  outcome: WebhookOutcome
  providerRef?: string | null
  amountMinor?: number
  currency?: PaymentCurrency
  metadata?: Record<string, unknown>
  payload?: unknown
}

export interface PaymentProvider {
  id: PaymentProviderId
  isConfigured(config: PaymentsConfig): boolean
  supportsCurrency(currency: PaymentCurrency): boolean
  createCheckout(
    input: CheckoutInput,
    config: PaymentsConfig,
  ): Promise<CheckoutResult>
  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer,
    config: PaymentsConfig,
  ): Promise<NormalizedWebhook>
  fetchStatus?(
    attempt: ProviderAttempt,
    config: PaymentsConfig,
  ): Promise<ProviderStatus | null>
  refund?(
    attempt: ProviderAttempt,
    amountMinor: number,
    reason: string,
    config: PaymentsConfig,
  ): Promise<void>
}

/** Thrown when a webhook signature is missing, expired or does not match. */
export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "WebhookVerificationError"
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") return value.trim()
    if (typeof value === "number" && Number.isFinite(value)) return String(value)
  }
  return undefined
}

export function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()]
  if (Array.isArray(direct)) return direct[0]
  return typeof direct === "string" ? direct : undefined
}

export function paymentCurrency(value: unknown): PaymentCurrency | undefined {
  if (typeof value !== "string") return undefined
  const upper = value.trim().toUpperCase()
  return upper === "USD" || upper === "BDT" ? upper : undefined
}

/** Accepts metadata as an object or a JSON string, plus snake/camel keys. */
export function metadataOf(value: unknown): Record<string, unknown> {
  if (isRecord(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    try {
      const parsed: unknown = JSON.parse(value)
      return isRecord(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

export function orderIdFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.order_id, metadata.orderId)
}

export function attemptIdFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.attempt_id, metadata.attemptId)
}

export function organizationIdFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.organization_id, metadata.organizationId)
}
