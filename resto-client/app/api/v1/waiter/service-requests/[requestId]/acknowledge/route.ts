import { defineRoute } from "@/lib/platform/http"
import { acknowledgeServiceRequest, waiterAcknowledgeContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  waiterAcknowledgeContract,
  async ({ ctx, params, requestId }) => {
    return acknowledgeServiceRequest(ctx, params.requestId, requestId)
  },
)
