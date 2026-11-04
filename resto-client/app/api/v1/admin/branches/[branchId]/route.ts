import { defineRoute } from "@/lib/platform/http"
import { editBranch, updateBranchContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateBranchContract,
  async ({ ctx, params, body, requestId }) => {
    return editBranch(ctx, params.branchId, body, requestId)
  },
)
