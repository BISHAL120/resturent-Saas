/**
 * Online payment contracts. Pure module (zod only).
 */
import { z } from "zod"

const guestAuth = { kind: "guest" } as const
const publicAuth = { kind: "public" } as const

export const onlinePaymentReferenceParams = z
  .object({ reference: z.string().min(1).max(40) })
  .strict()

export const onlinePaymentAttemptParams = z
  .object({
    reference: z.string().min(1).max(40),
    attemptId: z.string().min(1).max(64),
  })
  .strict()

const guestErrors = [
  "TENANT_NOT_FOUND",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "STATE_CONFLICT",
  "PAYMENT_PROVIDER_UNAVAILABLE",
] as const

export const storefrontPaymentOptionsContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/payment-options",
  summary:
    "Read whether online payment is available for the storefront branch currency.",
  auth: guestAuth,
  errors: ["TENANT_NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    success: {
      success: true,
      data: { onlineEnabled: true, provider: "paddle", currency: "USD" },
    },
  },
}

export const startOnlinePaymentContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/orders/[reference]/payments/online",
  summary:
    "Start (or reuse) an online checkout for the order's outstanding balance.",
  auth: guestAuth,
  params: onlinePaymentReferenceParams,
  successStatus: 201,
  rateLimit: { limit: 20, windowMs: 60_000 },
  errors: guestErrors,
  doc: {
    headers: { "x-order-token": "required; the token returned at order creation" },
    body: { name: "A Guest", email: "guest@example.com" },
    success: {
      success: true,
      data: {
        attemptId: "pat_01HX",
        provider: "paddle",
        checkoutUrl: "https://pay.paddle.io/...",
        status: "pending",
        amountMinor: 2165,
        currency: "USD",
        paidAt: null,
      },
    },
  },
}

export const onlinePaymentStatusContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/orders/[reference]/payments/online/[attemptId]",
  summary:
    "Read an online payment attempt; UddoktaPay attempts are verified server-side.",
  auth: guestAuth,
  params: onlinePaymentAttemptParams,
  errors: ["TENANT_NOT_FOUND", "NOT_FOUND"] as const,
  doc: {
    headers: { "x-order-token": "required; the token returned at order creation" },
    success: {
      success: true,
      data: {
        attemptId: "pat_01HX",
        provider: "uddoktapay",
        checkoutUrl: "https://pay.example.com/...",
        status: "pending",
        amountMinor: 10000,
        currency: "BDT",
        paidAt: null,
      },
    },
  },
}

const webhookErrors = ["VALIDATION_ERROR", "RATE_LIMITED"] as const

export const paddleWebhookContract = {
  method: "POST" as const,
  path: "/api/v1/payments/webhooks/paddle",
  summary: "Paddle webhook (raw body, Paddle-Signature verified, idempotent).",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: webhookErrors,
  doc: {
    headers: {
      "Paddle-Signature": "required; ts=<unix>;h1=<hex HMAC-SHA256>",
    },
  },
}

export const uddoktapayWebhookContract = {
  method: "POST" as const,
  path: "/api/v1/payments/webhooks/uddoktapay",
  summary:
    "UddoktaPay callback (JSON or form). Triggers a server-side verify call; never pays from payload alone.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: webhookErrors,
}

export const uddoktapayReturnPostContract = {
  method: "POST" as const,
  path: "/api/v1/payments/return/uddoktapay",
  summary:
    "UddoktaPay POST return target: verify, then redirect to the client order page.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: ["VALIDATION_ERROR", "NOT_FOUND", "RATE_LIMITED"] as const,
}

export const uddoktapayReturnGetContract = {
  method: "GET" as const,
  path: "/api/v1/payments/return/uddoktapay",
  summary:
    "UddoktaPay GET return target: verify, then redirect to the client order page.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: ["VALIDATION_ERROR", "NOT_FOUND", "RATE_LIMITED"] as const,
}

export const contracts = [
  storefrontPaymentOptionsContract,
  startOnlinePaymentContract,
  onlinePaymentStatusContract,
  paddleWebhookContract,
  uddoktapayWebhookContract,
  uddoktapayReturnPostContract,
  uddoktapayReturnGetContract,
] as const
