import { defineRoute } from "@/lib/platform/http"
import { getTable, waiterTableContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  waiterTableContract,
  async ({ ctx, params }) => {
    return getTable(ctx, params.tableId)
  },
)
