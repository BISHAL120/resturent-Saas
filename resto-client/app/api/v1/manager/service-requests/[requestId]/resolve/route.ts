import { defineRoute } from "@/lib/platform/http"
import { managerResolveContract, resolveServiceRequest } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerResolveContract,
  async ({ ctx, params, requestId }) => {
    return resolveServiceRequest(ctx, params.requestId, requestId)
  },
)
