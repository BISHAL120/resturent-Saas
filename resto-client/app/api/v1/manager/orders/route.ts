import { defineRoute } from "@/lib/platform/http"
import { listOrderPage, managerListOrdersContract } from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  managerListOrdersContract,
  async ({ ctx, query }) => {
    return listOrderPage(ctx, query)
  },
)
