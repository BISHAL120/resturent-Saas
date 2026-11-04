import { defineRoute } from "@/lib/platform/http"
import {
  addTable,
  createTableContract,
  getFloor,
  listTablesContract,
} from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listTablesContract, async ({ ctx }) => {
  return getFloor(ctx)
})

export const POST = defineRoute(
  createTableContract,
  async ({ ctx, body, requestId }) => {
    return addTable(ctx, body, requestId)
  },
)
