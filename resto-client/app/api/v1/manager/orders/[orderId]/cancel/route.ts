import { defineRoute } from "@/lib/platform/http"
import { cancelOrder, managerCancelContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerCancelContract,
  async ({ ctx, params, body, requestId }) => {
    return cancelOrder(ctx, params.orderId, body.reason, requestId)
  },
)
