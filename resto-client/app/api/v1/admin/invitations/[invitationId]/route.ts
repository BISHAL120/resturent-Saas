import { defineRoute } from "@/lib/platform/http"
import { revokeInvitation, revokeInvitationContract } from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const DELETE = defineRoute(
  revokeInvitationContract,
  async ({ ctx, params, requestId }) => {
    return revokeInvitation(ctx, params.invitationId, requestId)
  },
)
