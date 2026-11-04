import { defineRoute } from "@/lib/platform/http"
import { addOrderItems, addOrderItemsContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  addOrderItemsContract,
  async ({ ctx, params, body, requestId }) => {
    return addOrderItems(ctx, params.orderId, body, requestId)
  },
)
