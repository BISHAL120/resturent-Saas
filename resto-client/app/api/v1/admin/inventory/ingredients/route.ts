import { defineRoute } from "@/lib/platform/http"
import {
  addIngredient,
  createIngredientContract,
  getIngredients,
  listIngredientsContract,
} from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listIngredientsContract, async ({ ctx }) => {
  return getIngredients(ctx)
})

export const POST = defineRoute(
  createIngredientContract,
  async ({ ctx, body, requestId }) => {
    return addIngredient(ctx, body, requestId)
  },
)
