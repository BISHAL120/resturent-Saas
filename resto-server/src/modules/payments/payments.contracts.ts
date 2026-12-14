/**
 * Payment contracts. Pure module (zod only).
 */
import { z } from "zod"

const waiterAuth = { kind: "roles", roles: ["Waiter"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const
const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const orderIdParams = z
  .object({ orderId: z.string().min(1).max(64) })
  .strict()
export const paymentParams = z
  .object({ paymentId: z.string().min(1).max(64) })
  .strict()

export const capturePaymentBody = z
  .object({
    method: z.enum(["cash", "card", "wallet"]),
    amountMinor: z.number().int().min(1).max(10_000_000),
    tipMinor: z.number().int().min(0).max(1_000_000).optional(),
  })
  .strict()

export const refundBody = z
  .object({
    amountMinor: z.number().int().min(1).max(10_000_000),
    reason: z.string().trim().min(3).max(500),
  })
  .strict()

export const listPaymentsQuery = z
  .object({
    orderId: z.string().min(1).max(64).optional(),
    method: z.enum(["cash", "card", "wallet"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

const paymentErrors = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "SUBSCRIPTION_INACTIVE",
  "TENANT_NOT_FOUND",
] as const

export const capturePaymentContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/orders/[orderId]/payments",
  summary: "Capture a cash, card or wallet payment against an order balance.",
  auth: waiterAuth,
  params: orderIdParams,
  body: capturePaymentBody,
  successStatus: 201,
  errors: [...paymentErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    headers: {
      "Idempotency-Key": "required; replay returns the original payment",
    },
    body: { method: "card", amountMinor: 1200, tipMinor: 200 },
    success: {
      success: true,
      data: {
        payment: {
          id: "pay_01HX",
          orderId: "ord_01HX",
          type: "payment",
          method: "card",
          amountMinor: 1200,
          tipMinor: 200,
          status: "captured",
          reference: "PAY-4F2A9C",
        },
        balance: {
          totalMinor: 2598,
          paidMinor: 1200,
          refundedMinor: 0,
          balanceMinor: 1398,
        },
      },
    },
  },
}

export const orderPaymentsContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/orders/[orderId]/payments",
  summary: "Read an order's payments and remaining balance.",
  auth: waiterAuth,
  params: orderIdParams,
  errors: [...paymentErrors, "NOT_FOUND"] as const,
}

export const managerPaymentsContract = {
  method: "GET" as const,
  path: "/api/v1/manager/payments",
  summary: "List captured payments and refunds.",
  auth: managerAuth,
  query: listPaymentsQuery,
  errors: paymentErrors,
}

export const adminPaymentsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/payments",
  summary: "List captured payments and refunds.",
  auth: adminAuth,
  query: listPaymentsQuery,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const refundContract = {
  method: "POST" as const,
  path: "/api/v1/admin/payments/[paymentId]/refund",
  summary: "Refund part or all of a captured payment (Admin only).",
  auth: adminAuth,
  params: paymentParams,
  body: refundBody,
  errors: [
    "VALIDATION_ERROR",
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "NOT_FOUND",
    "STATE_CONFLICT",
    "TENANT_NOT_FOUND",
    "IDEMPOTENCY_CONFLICT",
  ] as const,
  doc: {
    headers: {
      "Idempotency-Key": "optional; when supplied, replay returns the original refund",
    },
    body: { amountMinor: 1200, reason: "Customer complaint" },
  },
}

export const contracts = [
  capturePaymentContract,
  orderPaymentsContract,
  managerPaymentsContract,
  adminPaymentsContract,
  refundContract,
] as const
