import { defineRoute } from "@/lib/platform/http"
import { addItem, createItemContract } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  createItemContract,
  async ({ ctx, body, requestId }) => {
    return addItem(ctx, body, requestId)
  },
)
