import { defineRoute } from "@/lib/platform/http"
import { adminCancelContract, cancelOrder } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  adminCancelContract,
  async ({ ctx, params, body, requestId }) => {
    return cancelOrder(ctx, params.orderId, body.reason, requestId)
  },
)
