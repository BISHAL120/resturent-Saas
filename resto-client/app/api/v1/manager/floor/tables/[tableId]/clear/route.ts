import { defineRoute } from "@/lib/platform/http"
import { clearTable, managerClearTableContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerClearTableContract,
  async ({ ctx, params, requestId }) => {
    return clearTable(ctx, params.tableId, requestId)
  },
)
