import { defineRoute } from "@/lib/platform/http"
import { refundContract, refundPayment } from "@/modules/payments"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  refundContract,
  async ({ ctx, params, body, requestId }) => {
    return refundPayment(ctx, params.paymentId, body, requestId)
  },
)
