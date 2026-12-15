/**
 * Billing contracts. Pure module (zod only).
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const publicAuth = { kind: "public" } as const

export const checkoutBody = z
  .object({
    planKey: z.string().trim().min(1).max(40),
    interval: z.enum(["monthly", "yearly"]),
    region: z.enum(["BD", "GLOBAL"]).optional(),
    currency: z.enum(["BDT", "USD"]).optional(),
  })
  .strict()

export const billingPlansContract = {
  method: "GET" as const,
  path: "/api/v1/admin/billing/plans",
  summary: "List the subscription plans, prices, trial and grace days.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
  doc: {
    success: {
      success: true,
      data: [
        {
          key: "starter",
          name: "Starter",
          trialDays: 14,
          graceDays: 7,
          prices: {
            monthly: { BDT: { amountMinor: 200000 }, USD: { amountMinor: 2900 } },
            yearly: { BDT: { amountMinor: 2000000 }, USD: { amountMinor: 29000 } },
          },
        },
      ],
    },
  },
}

export const billingSubscriptionContract = {
  method: "GET" as const,
  path: "/api/v1/admin/billing/subscription",
  summary:
    "Read the current subscription, access state and invoice (billing) history.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
  doc: {
    success: {
      success: true,
      data: {
        subscription: {
          id: "sub_01HX",
          planKey: "growth",
          interval: "monthly",
          status: "active",
          provider: "paddle",
          currentPeriodEnd: "2026-02-01T00:00:00.000Z",
        },
        access: {
          status: "active",
          access: "full",
          warning: false,
          periodEnd: "2026-02-01T00:00:00.000Z",
          graceEndsAt: null,
        },
        invoices: [],
      },
    },
  },
}

export const billingCheckoutContract = {
  method: "POST" as const,
  path: "/api/v1/admin/billing/checkout",
  summary:
    "Start a hosted subscription checkout (BDT → UddoktaPay, other → Paddle).",
  auth: adminAuth,
  body: checkoutBody,
  successStatus: 201,
  rateLimit: { limit: 20, windowMs: 60_000 },
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "VALIDATION_ERROR",
    "TENANT_NOT_FOUND",
    "BILLING_PROVIDER_UNAVAILABLE",
    "INTERNAL",
  ] as const,
  doc: {
    body: { planKey: "growth", interval: "monthly", region: "BD" },
    success: {
      success: true,
      data: {
        invoiceId: "inv_01HX",
        planKey: "growth",
        interval: "monthly",
        provider: "uddoktapay",
        checkoutUrl: "https://pay.example.com/...",
        status: "pending",
        amountMinor: 400000,
        currency: "BDT",
      },
    },
  },
}

export const billingCancelContract = {
  method: "POST" as const,
  path: "/api/v1/admin/billing/cancel",
  summary: "Cancel the subscription at the end of the current period.",
  auth: adminAuth,
  rateLimit: { limit: 10, windowMs: 60_000 },
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "TENANT_NOT_FOUND",
    "NOT_FOUND",
    "BILLING_PROVIDER_UNAVAILABLE",
  ] as const,
  doc: {
    success: {
      success: true,
      data: { subscription: { status: "cancelled" }, access: { access: "full" } },
    },
  },
}

const webhookErrors = ["VALIDATION_ERROR", "RATE_LIMITED"] as const

export const paddleWebhookContract = {
  method: "POST" as const,
  path: "/api/v1/payments/webhooks/paddle",
  summary: "Paddle subscription webhook (raw body, HMAC verified, idempotent).",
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
    "UddoktaPay billing callback (JSON or form). Triggers a server-side verify call; never pays from the payload alone.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: webhookErrors,
}

export const uddoktapayReturnPostContract = {
  method: "POST" as const,
  path: "/api/v1/payments/return/uddoktapay",
  summary:
    "UddoktaPay POST return target: verify the invoice, then redirect to the billing page.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: ["VALIDATION_ERROR", "NOT_FOUND", "RATE_LIMITED"] as const,
}

export const uddoktapayReturnGetContract = {
  method: "GET" as const,
  path: "/api/v1/payments/return/uddoktapay",
  summary:
    "UddoktaPay GET return target: verify the invoice, then redirect to the billing page.",
  auth: publicAuth,
  rateLimit: { limit: 240, windowMs: 60_000 },
  errors: ["VALIDATION_ERROR", "NOT_FOUND", "RATE_LIMITED"] as const,
}

export const contracts = [
  billingPlansContract,
  billingSubscriptionContract,
  billingCheckoutContract,
  billingCancelContract,
  paddleWebhookContract,
  uddoktapayWebhookContract,
  uddoktapayReturnPostContract,
  uddoktapayReturnGetContract,
] as const
