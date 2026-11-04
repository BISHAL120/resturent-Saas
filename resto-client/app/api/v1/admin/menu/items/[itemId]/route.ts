import { defineRoute } from "@/lib/platform/http"
import {
  deleteItemContract,
  editItem,
  removeItem,
  updateItemContract,
} from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateItemContract,
  async ({ ctx, params, body, requestId }) => {
    return editItem(ctx, params.itemId, body, requestId)
  },
)

export const DELETE = defineRoute(
  deleteItemContract,
  async ({ ctx, params, requestId }) => {
    return removeItem(ctx, params.itemId, requestId)
  },
)
