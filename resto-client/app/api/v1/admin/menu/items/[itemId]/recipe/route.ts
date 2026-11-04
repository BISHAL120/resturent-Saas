import { defineRoute } from "@/lib/platform/http"
import {
  getRecipe,
  getRecipeContract,
  setRecipe,
  setRecipeContract,
} from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(getRecipeContract, async ({ ctx, params }) => {
  return getRecipe(ctx, params.itemId)
})

export const PUT = defineRoute(
  setRecipeContract,
  async ({ ctx, params, body, requestId }) => {
    return setRecipe(ctx, params.itemId, body.lines, requestId)
  },
)
