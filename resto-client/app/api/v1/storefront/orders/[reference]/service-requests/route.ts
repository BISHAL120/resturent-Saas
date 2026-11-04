import { defineRoute } from "@/lib/platform/http"
import { callWaiter, storefrontServiceRequestContract } from "@/modules/storefront"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const POST = defineRoute(
  storefrontServiceRequestContract,
  async ({ ctx, params, body, request }) => {
    return callWaiter(
      ctx,
      params.reference,
      request.headers.get("x-order-token") ?? undefined,
      body,
    )
  },
)
