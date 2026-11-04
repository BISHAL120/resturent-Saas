import { defineRoute } from "@/lib/platform/http"
import { adminPaymentsContract, listPaymentPage } from "@/modules/payments"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(adminPaymentsContract, async ({ ctx, query }) => {
  return listPaymentPage(ctx, query)
})
