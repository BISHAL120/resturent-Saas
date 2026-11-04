import { defineRoute } from "@/lib/platform/http"
import {
  setMemberRoles,
  updateMemberRolesContract,
} from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateMemberRolesContract,
  async ({ ctx, params, body, requestId }) => {
    return setMemberRoles(ctx, params.memberId, body.roles, requestId)
  },
)
