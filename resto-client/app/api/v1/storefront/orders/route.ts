import { defineRoute } from "@/lib/platform/http"
import { placeOrder, storefrontCreateOrderContract } from "@/modules/storefront"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  storefrontCreateOrderContract,
  async ({ ctx, body, request, requestId }) => {
    const key = request.headers.get("idempotency-key")?.trim()
    return placeOrder(ctx, body, key, requestId)
  },
)
