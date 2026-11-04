import { defineRoute } from "@/lib/platform/http"
import {
  capturePayment,
  capturePaymentContract,
  getOrderPayments,
  orderPaymentsContract,
} from "@/modules/payments"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  orderPaymentsContract,
  async ({ ctx, params }) => {
    return getOrderPayments(ctx, params.orderId)
  },
)

export const POST = defineRoute(
  capturePaymentContract,
  async ({ ctx, params, body, request, requestId }) => {
    const key = request.headers.get("idempotency-key")?.trim()
    return capturePayment(ctx, params.orderId, body, key, requestId)
  },
)
