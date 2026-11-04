import { defineRoute } from "@/lib/platform/http"
import {
  editCustomer,
  getCustomer,
  getCustomerContract,
  updateCustomerContract,
} from "@/modules/crm"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(getCustomerContract, async ({ ctx, params }) => {
  return getCustomer(ctx, params.customerId)
})

export const PATCH = defineRoute(
  updateCustomerContract,
  async ({ ctx, params, body, requestId }) => {
    return editCustomer(ctx, params.customerId, body, requestId)
  },
)
