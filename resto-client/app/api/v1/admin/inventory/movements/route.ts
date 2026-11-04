import { defineRoute } from "@/lib/platform/http"
import { listMovementsContract, movementPage } from "@/modules/inventory"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listMovementsContract, async ({ ctx, query }) => {
  return movementPage(ctx, query)
})
