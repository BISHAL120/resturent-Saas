import { defineRoute } from "@/lib/platform/http"
import { listWorkspaceMembers, membersContract } from "@/modules/identity"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(membersContract, async ({ ctx }) => {
  return listWorkspaceMembers(ctx)
})
