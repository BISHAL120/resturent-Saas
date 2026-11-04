import { defineRoute } from "@/lib/platform/http"
import { getActiveOffers, storefrontOffersContract } from "@/modules/offers"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(storefrontOffersContract, async ({ ctx }) => {
  return getActiveOffers(ctx)
})
