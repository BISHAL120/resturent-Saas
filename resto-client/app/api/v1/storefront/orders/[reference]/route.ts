import { defineRoute } from "@/lib/platform/http"
import { storefrontGetOrderContract, trackOrder } from "@/modules/storefront"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(
  storefrontGetOrderContract,
  async ({ ctx, params, request }) => {
    return trackOrder(ctx, params.reference, request.headers.get("x-order-token") ?? undefined)
  },
)
