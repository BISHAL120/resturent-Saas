import { defineRoute } from "@/lib/platform/http"
import { acknowledgeServiceRequest, managerAcknowledgeContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerAcknowledgeContract,
  async ({ ctx, params, requestId }) => {
    return acknowledgeServiceRequest(ctx, params.requestId, requestId)
  },
)
