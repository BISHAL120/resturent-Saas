import { defineRoute } from "@/lib/platform/http"
import { addStockMovement, createMovementContract } from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  createMovementContract,
  async ({ ctx, params, body, requestId }) => {
    return addStockMovement(ctx, params.ingredientId, body, requestId)
  },
)
