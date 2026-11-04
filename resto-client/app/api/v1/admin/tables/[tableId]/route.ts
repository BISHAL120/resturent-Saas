import { defineRoute } from "@/lib/platform/http"
import {
  deleteTableContract,
  editTable,
  removeTable,
  updateTableContract,
} from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateTableContract,
  async ({ ctx, params, body, requestId }) => {
    return editTable(ctx, params.tableId, body, requestId)
  },
)

export const DELETE = defineRoute(
  deleteTableContract,
  async ({ ctx, params, requestId }) => {
    return removeTable(ctx, params.tableId, requestId)
  },
)
