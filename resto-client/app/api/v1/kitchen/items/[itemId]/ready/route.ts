import { defineRoute } from "@/lib/platform/http"
import { kitchenReadyContract, readyKitchenItem } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  kitchenReadyContract,
  async ({ ctx, params, requestId }) => {
    return readyKitchenItem(ctx, params.itemId, requestId)
  },
)
