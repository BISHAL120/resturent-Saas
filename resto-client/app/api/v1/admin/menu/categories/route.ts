import { defineRoute } from "@/lib/platform/http"
import { addCategory, createCategoryContract } from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  createCategoryContract,
  async ({ ctx, body, requestId }) => {
    return addCategory(ctx, body, requestId)
  },
)
