import { defineRoute } from "@/lib/platform/http"
import { adminAvailabilityContract, changeAvailability } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  adminAvailabilityContract,
  async ({ ctx, params, body, requestId }) => {
    return changeAvailability(ctx, params.itemId, body, requestId)
  },
)
