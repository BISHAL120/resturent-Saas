import { defineRoute } from "@/lib/platform/http"
import { adminListOrdersContract, listOrderPage } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(adminListOrdersContract, async ({ ctx, query }) => {
  return listOrderPage(ctx, query)
})
