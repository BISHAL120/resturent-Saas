/**
 * Paddle (global, non-BDT).
 *
 * Checkout creates an inline (non-catalog) transaction. Webhooks are trusted
 * only after the Paddle-Signature HMAC is verified against the raw body, and the
 * service still requires the transaction amount/currency to match the attempt.
 */
import { createHmac, timingSafeEqual } from "node:crypto"

import { minorFromInteger } from "../amounts"
import { readJson, sha256Hex, timeoutSignal } from "../http"
import {
  attemptIdFromMetadata,
  firstString,
  headerValue,
  isRecord,
  orderIdFromMetadata,
  organizationIdFromMetadata,
  paymentCurrency,
  WebhookVerificationError,
  type CheckoutInput,
  type CheckoutResult,
  type NormalizedWebhook,
  type PaymentCurrency,
  type PaymentProvider,
  type PaymentsConfig,
  type ProviderAttempt,
  type WebhookOutcome,
} from "../types"

const SANDBOX_API = "https://sandbox-api.paddle.com"
const LIVE_API = "https://api.paddle.com"

export type PaddleSignature = {
  ts: number
  signatures: string[]
}

export function parsePaddleSignature(header: string): PaddleSignature | null {
  let ts: number | undefined
  const signatures: string[] = []

  for (const part of header.split(";")) {
    const separator = part.indexOf("=")
    if (separator === -1) continue
    const key = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (key === "ts") ts = Number(value)
    if (key === "h1" && value) signatures.push(value)
  }

  if (
    ts === undefined ||
    !Number.isInteger(ts) ||
    signatures.length === 0
  ) {
    return null
  }
  return { ts, signatures }
}

export function verifyPaddleSignature(input: {
  secret: string
  rawBody: Buffer
  header: string
  toleranceSeconds: number
  nowSeconds?: number
}): boolean {
  if (!input.secret) return false
  const parsed = parsePaddleSignature(input.header)
  if (!parsed) return false

  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (Math.abs(now - parsed.ts) > input.toleranceSeconds) return false

  const expected = createHmac("sha256", input.secret)
    .update(`${parsed.ts}:${input.rawBody.toString("utf8")}`)
    .digest("hex")
  const expectedBuffer = Buffer.from(expected, "utf8")

  return parsed.signatures.some((signature) => {
    if (!/^[0-9a-f]+$/i.test(signature)) return false
    const candidate = Buffer.from(signature, "utf8")
    return (
      candidate.length === expectedBuffer.length &&
      timingSafeEqual(candidate, expectedBuffer)
    )
  })
}

function outcomeFor(eventType: string): WebhookOutcome {
  switch (eventType) {
    case "transaction.completed":
      return "paid"
    case "transaction.payment_failed":
      return "failed"
    case "transaction.canceled":
    case "transaction.cancelled":
      return "cancelled"
    default:
      return "ignored"
  }
}

function amountFromItems(data: Record<string, unknown>): number | undefined {
  if (!Array.isArray(data.items)) return undefined
  let total = 0
  for (const entry of data.items) {
    if (!isRecord(entry)) continue
    const price = isRecord(entry.price)
      ? entry.price
      : isRecord(entry.unit_price)
        ? { unit_price: entry.unit_price }
        : {}
    const unitPrice = isRecord(price.unit_price) ? price.unit_price : {}
    const unit = minorFromInteger(unitPrice.amount)
    const quantity = Number(entry.quantity ?? 1)
    if (unit === undefined) continue
    total += unit * (Number.isFinite(quantity) && quantity > 0 ? quantity : 1)
  }
  return total > 0 ? total : undefined
}

export function parsePaddleEvent(
  payload: Record<string, unknown>,
  rawBody: Buffer,
): NormalizedWebhook {
  const data = isRecord(payload.data) ? payload.data : {}
  const customData = isRecord(data.custom_data)
    ? data.custom_data
    : isRecord(data.customData)
      ? data.customData
      : {}
  const details = isRecord(data.details) ? data.details : {}
  const totals = isRecord(details.totals) ? details.totals : {}

  const amountMinor =
    minorFromInteger(totals.total) ??
    minorFromInteger(totals.subtotal) ??
    amountFromItems(data)

  const currency =
    paymentCurrency(totals.currency_code) ??
    paymentCurrency(data.currency_code)

  const eventType = firstString(payload.event_type, payload.eventType) ?? "unknown"
  const eventId =
    firstString(payload.event_id, payload.eventId) ??
    "paddle:" + sha256Hex(rawBody)

  return {
    eventId,
    eventType,
    providerRef:
      firstString(data.id, data.transaction_id, data.transactionId) ?? null,
    customData: {
      orderId: orderIdFromMetadata(customData),
      attemptId: attemptIdFromMetadata(customData),
      organizationId: organizationIdFromMetadata(customData),
    },
    amountMinor,
    currency,
    outcome: outcomeFor(eventType),
    payload,
  }
}

function apiBase(config: PaymentsConfig): string {
  if (config.paddle.apiBase.trim()) {
    return config.paddle.apiBase.replace(/\/+$/, "")
  }
  return config.paddle.environment === "live" ? LIVE_API : SANDBOX_API
}

export const paddleProvider: PaymentProvider = {
  id: "paddle",

  isConfigured(config: PaymentsConfig): boolean {
    return config.paddle.apiKey.trim() !== ""
  },

  supportsCurrency(currency: PaymentCurrency): boolean {
    return currency !== "BDT"
  },

  async createCheckout(
    input: CheckoutInput,
    config: PaymentsConfig,
  ): Promise<CheckoutResult> {
    const description = "Order " + input.orderReference
    const response = await config.fetch(apiBase(config) + "/transactions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: "Bearer " + config.paddle.apiKey,
      },
      body: JSON.stringify({
        items: [
          {
            quantity: 1,
            price: {
              description,
              name: description,
              unit_price: {
                amount: String(input.amountMinor),
                currency_code: input.currency,
              },
              product: {
                name: description,
                tax_category: config.paddle.taxCategory,
              },
            },
          },
        ],
        currency_code: input.currency,
        custom_data: {
          order_id: input.orderId,
          organization_id: input.organizationId,
          attempt_id: input.attemptId,
        },
      }),
      signal: timeoutSignal(),
    })

    if (!response.ok) {
      throw new Error("Paddle transaction request failed.")
    }

    const payload = await readJson(response)
    const record = isRecord(payload) ? payload : {}
    const data: Record<string, unknown> = isRecord(record.data) ? record.data : {}
    const checkout: Record<string, unknown> = isRecord(data.checkout)
      ? data.checkout
      : {}
    const providerRef = firstString(data.id)
    const checkoutUrl = firstString(checkout.url, data.checkout_url)
    if (!checkoutUrl) {
      throw new Error("Paddle did not return a checkout URL.")
    }
    return { providerRef, checkoutUrl }
  },

  async verifyWebhook(
    headers,
    rawBody: Buffer,
    config: PaymentsConfig,
  ): Promise<NormalizedWebhook> {
    const header = headerValue(headers, "paddle-signature")
    if (!header) {
      throw new WebhookVerificationError("Missing Paddle-Signature header.")
    }
    if (!config.paddle.webhookSecret) {
      throw new WebhookVerificationError("Paddle webhook secret is not configured.")
    }
    if (
      !verifyPaddleSignature({
        secret: config.paddle.webhookSecret,
        rawBody,
        header,
        toleranceSeconds: config.paddle.toleranceSeconds,
      })
    ) {
      throw new WebhookVerificationError("Invalid Paddle webhook signature.")
    }

    let payload: unknown
    try {
      payload = JSON.parse(rawBody.toString("utf8")) as unknown
    } catch {
      throw new WebhookVerificationError("Invalid Paddle webhook body.")
    }
    if (!isRecord(payload)) {
      throw new WebhookVerificationError("Invalid Paddle webhook body.")
    }
    return parsePaddleEvent(payload, rawBody)
  },

  async refund(
    attempt: ProviderAttempt,
    _amountMinor: number,
    reason: string,
    config: PaymentsConfig,
  ): Promise<void> {
    if (!attempt.providerRef) {
      throw new Error("Paddle refund requires a transaction reference.")
    }
    const response = await config.fetch(apiBase(config) + "/adjustments", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: "Bearer " + config.paddle.apiKey,
      },
      body: JSON.stringify({
        action: "refund",
        transaction_id: attempt.providerRef,
        reason,
        type: "full",
      }),
      signal: timeoutSignal(),
    })
    if (!response.ok) {
      throw new Error("Paddle refund request failed.")
    }
  },
}
