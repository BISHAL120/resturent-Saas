import { defineRoute } from "@/lib/platform/http"
import { changeAvailability, managerAvailabilityContract } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  managerAvailabilityContract,
  async ({ ctx, params, body, requestId }) => {
    return changeAvailability(ctx, params.itemId, body, requestId)
  },
)
