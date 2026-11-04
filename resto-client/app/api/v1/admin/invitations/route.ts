import { defineRoute } from "@/lib/platform/http"
import {
  createInvitationContract,
  inviteMember,
  listInvitations,
  listInvitationsContract,
} from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listInvitationsContract, async ({ ctx }) => {
  return listInvitations(ctx)
})

export const POST = defineRoute(
  createInvitationContract,
  async ({ ctx, body, requestId }) => {
    return inviteMember(ctx, body.email, requestId)
  },
)
