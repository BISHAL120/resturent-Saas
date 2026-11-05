import { defineRoute } from "@/lib/platform/http"
import {
  updateMember,
  updateMemberRolesContract,
} from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateMemberRolesContract,
  async ({ ctx, params, body, requestId }) => {
    return updateMember(ctx, params.memberId, body, requestId)
  },
)
