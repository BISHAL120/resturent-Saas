import { defineRoute } from "@/lib/platform/http"
import { kitchenStartContract, startKitchenItem } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  kitchenStartContract,
  async ({ ctx, params, requestId }) => {
    return startKitchenItem(ctx, params.itemId, requestId)
  },
)
