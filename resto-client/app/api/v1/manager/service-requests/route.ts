import { defineRoute } from "@/lib/platform/http"
import { listServiceRequests, managerListRequestsContract } from "@/modules/service"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(managerListRequestsContract, async ({ ctx, query }) => {
  return listServiceRequests(ctx, query)
})
