import { defineRoute } from "@/lib/platform/http"
import { listCustomerPage, listCustomersContract } from "@/modules/crm"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listCustomersContract, async ({ ctx, query }) => {
  return listCustomerPage(ctx, query)
})
