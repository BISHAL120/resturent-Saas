import { defineRoute } from "@/lib/platform/http"
import { managerTransferTableContract, transferTable } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  managerTransferTableContract,
  async ({ ctx, params, body, requestId }) => {
    return transferTable(ctx, params.tableId, body.toTableId, requestId)
  },
)
