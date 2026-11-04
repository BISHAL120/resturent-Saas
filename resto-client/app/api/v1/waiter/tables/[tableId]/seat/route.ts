import { defineRoute } from "@/lib/platform/http"
import { seatTable, waiterSeatContract } from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  waiterSeatContract,
  async ({ ctx, params, body, requestId }) => {
    return seatTable(ctx, params.tableId, body.guestCount, requestId)
  },
)
