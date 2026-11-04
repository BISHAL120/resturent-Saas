import { defineRoute } from "@/lib/platform/http"
import {
  createOrderContract,
  createWaiterOrder,
  listOrderPage,
  waiterListOrdersContract,
} from "@/modules/orders"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  waiterListOrdersContract,
  async ({ ctx, query }) => {
    return listOrderPage(ctx, query)
  },
)

export const POST = defineRoute(
  createOrderContract,
  async ({ ctx, body, request, requestId }) => {
    const key = request.headers.get("idempotency-key")?.trim()
    return createWaiterOrder(ctx, body, key, requestId)
  },
)