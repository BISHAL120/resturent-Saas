import { defineRoute } from "@/lib/platform/http"
import { listServiceRequests, waiterListRequestsContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(waiterListRequestsContract, async ({ ctx, query }) => {
  return listServiceRequests(ctx, query)
})
