import { defineRoute } from "@/lib/platform/http"
import {
  getOperations,
  managerOperationsContract,
  managerUpdateOperationsContract,
  updateOperations,
} from "@/modules/floor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(managerOperationsContract, async ({ ctx }) => {
  return getOperations(ctx)
})

export const PATCH = defineRoute(
  managerUpdateOperationsContract,
  async ({ ctx, body, requestId }) => {
    return updateOperations(ctx, body, requestId)
  },
)
