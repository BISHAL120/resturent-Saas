import { defineRoute } from "@/lib/platform/http"
import { editIngredient, updateIngredientContract } from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateIngredientContract,
  async ({ ctx, params, body, requestId }) => {
    return editIngredient(ctx, params.ingredientId, body, requestId)
  },
)
