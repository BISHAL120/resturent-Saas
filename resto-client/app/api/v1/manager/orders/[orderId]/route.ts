import { defineRoute } from "@/lib/platform/http"
import { getOrder, managerGetOrderContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  managerGetOrderContract,
  async ({ ctx, params }) => {
    return getOrder(ctx, params.orderId)
  },
)
