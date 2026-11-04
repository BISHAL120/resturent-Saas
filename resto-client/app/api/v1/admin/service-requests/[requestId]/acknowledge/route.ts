import { defineRoute } from "@/lib/platform/http"
import { acknowledgeServiceRequest, adminAcknowledgeContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  adminAcknowledgeContract,
  async ({ ctx, params, requestId }) => {
    return acknowledgeServiceRequest(ctx, params.requestId, requestId)
  },
)
