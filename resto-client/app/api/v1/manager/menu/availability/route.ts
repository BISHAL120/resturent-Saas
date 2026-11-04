import { defineRoute } from "@/lib/platform/http"
import { getManagerAvailability, managerAvailabilityListContract } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  managerAvailabilityListContract,
  async ({ ctx }) => {
    return getManagerAvailability(ctx)
  },
)
