import { defineRoute } from "@/lib/platform/http"
import { listPaymentPage, managerPaymentsContract } from "@/modules/payments"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  managerPaymentsContract,
  async ({ ctx, query }) => {
    return listPaymentPage(ctx, query)
  },
)
