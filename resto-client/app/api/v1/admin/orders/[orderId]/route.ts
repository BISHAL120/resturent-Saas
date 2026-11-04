import { defineRoute } from "@/lib/platform/http"
import { adminGetOrderContract, getOrder } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(adminGetOrderContract, async ({ ctx, params }) => {
  return getOrder(ctx, params.orderId)
})
