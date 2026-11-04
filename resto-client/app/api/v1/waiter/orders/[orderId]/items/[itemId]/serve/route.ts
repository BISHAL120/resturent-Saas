import { defineRoute } from "@/lib/platform/http"
import { serveItem, serveOrderItemContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  serveOrderItemContract,
  async ({ ctx, params, requestId }) => {
    return serveItem(ctx, params.orderId, params.itemId, requestId)
  },
)
