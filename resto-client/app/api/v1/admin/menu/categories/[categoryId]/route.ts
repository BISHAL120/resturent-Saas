import { defineRoute } from "@/lib/platform/http"
import {
  deleteCategoryContract,
  editCategory,
  removeCategory,
  updateCategoryContract,
} from "@/modules/catalog"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateCategoryContract,
  async ({ ctx, params, body, requestId }) => {
    return editCategory(ctx, params.categoryId, body, requestId)
  },
)

export const DELETE = defineRoute(
  deleteCategoryContract,
  async ({ ctx, params, requestId }) => {
    return removeCategory(ctx, params.categoryId, requestId)
  },
)
