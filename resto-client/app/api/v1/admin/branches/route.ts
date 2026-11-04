import { defineRoute } from "@/lib/platform/http"
import { getBranches, listBranchesContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listBranchesContract, async ({ ctx }) => {
  return getBranches(ctx)
})
