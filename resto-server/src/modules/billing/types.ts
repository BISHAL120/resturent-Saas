/**
 * Billing provider contract.
 *
 * Providers are stateless adapters: the billing service owns persistence,
 * routing and the paid transition. A provider only talks HTTP and normalises
 * payloads, so a new gateway is one file under `providers/` plus a registry
 * entry. Paddle signature verification and the UddoktaPay verify-call trust
 * model live here, never in the service.
 */
export type PaymentProviderId = "uddoktapay" | "paddle" | "manual"

export type PaymentCurrency = "USD" | "BDT"

export type BillingIntervalName = "monthly" | "yearly"

export type PaymentsConfig = {
  publicBaseUrl: string
  returnUrl: string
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
  invoiceId: string
  planKey: string
  interval: BillingIntervalName
  description: string
  /** Paddle catalog price id. UddoktaPay ignores it. */
  providerPriceId?: string | null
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
  /** Transaction/invoice id used to locate a SubscriptionInvoice. */
  providerRef: string | null
  /** Paddle subscription id (recurring billing). */
  providerSubscriptionRef: string | null
  customData: {
    organizationId?: string
    invoiceId?: string
    planKey?: string
    interval?: string
  }
  amountMinor?: number
  currency?: PaymentCurrency
  /** Raw Paddle subscription status (active, past_due, canceled, ...). */
  subscriptionStatus?: string | null
  periodStart?: Date | null
  periodEnd?: Date | null
  outcome: WebhookOutcome
  payload: unknown
}

/** Minimal invoice shape a provider needs for verify/cancel calls. */
export type ProviderInvoice = {
  id: string
  organizationId: string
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
    invoice: ProviderInvoice,
    config: PaymentsConfig,
  ): Promise<ProviderStatus | null>
  cancelSubscription?(
    providerSubscriptionRef: string,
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

/** Thrown when a provider or a plan's provider price is not configured. */
export class ProviderUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ProviderUnavailableError"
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

export function organizationIdFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.organization_id, metadata.organizationId)
}

export function invoiceIdFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.invoice_id, metadata.invoiceId)
}

export function planKeyFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  return firstString(metadata.plan_key, metadata.planKey)
}

export function intervalFromMetadata(
  metadata: Record<string, unknown>,
): string | undefined {
  const value = firstString(metadata.interval)
  return value === "monthly" || value === "yearly" ? value : undefined
}

export function isoDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}
