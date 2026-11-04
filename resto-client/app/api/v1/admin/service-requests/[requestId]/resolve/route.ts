import { defineRoute } from "@/lib/platform/http"
import { adminResolveContract, resolveServiceRequest } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  adminResolveContract,
  async ({ ctx, params, requestId }) => {
    return resolveServiceRequest(ctx, params.requestId, requestId)
  },
)
