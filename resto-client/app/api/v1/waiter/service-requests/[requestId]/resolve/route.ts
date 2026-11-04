import { defineRoute } from "@/lib/platform/http"
import { resolveServiceRequest, waiterResolveContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  waiterResolveContract,
  async ({ ctx, params, requestId }) => {
    return resolveServiceRequest(ctx, params.requestId, requestId)
  },
)
