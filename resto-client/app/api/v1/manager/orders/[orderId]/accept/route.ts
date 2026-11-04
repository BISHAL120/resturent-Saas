import { defineRoute } from "@/lib/platform/http"
import { acceptOrder, managerAcceptContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerAcceptContract,
  async ({ ctx, params, requestId }) => {
    return acceptOrder(ctx, params.orderId, requestId)
  },
)
