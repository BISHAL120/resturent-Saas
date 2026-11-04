import { defineRoute } from "@/lib/platform/http"
import {
  addOffer,
  createOfferContract,
  getOffers,
  listOffersContract,
} from "@/modules/offers"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const GET = defineRoute(listOffersContract, async ({ ctx }) => {
  return getOffers(ctx)
})

export const POST = defineRoute(
  createOfferContract,
  async ({ ctx, body, requestId }) => {
    return addOffer(ctx, body, requestId)
  },
)
