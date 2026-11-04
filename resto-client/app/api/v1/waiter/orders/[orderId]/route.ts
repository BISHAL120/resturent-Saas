import { defineRoute } from "@/lib/platform/http"
import { getOrder, waiterGetOrderContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  waiterGetOrderContract,
  async ({ ctx, params }) => {
    return getOrder(ctx, params.orderId)
  },
)
