import { defineRoute } from "@/lib/platform/http"
import { adminListRequestsContract, listServiceRequests } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(adminListRequestsContract, async ({ ctx, query }) => {
  return listServiceRequests(ctx, query)
})
