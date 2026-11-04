import { defineRoute } from "@/lib/platform/http"
import {
  deleteOfferContract,
  editOffer,
  removeOffer,
  updateOfferContract,
} from "@/modules/offers"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export const PATCH = defineRoute(
  updateOfferContract,
  async ({ ctx, params, body, requestId }) => {
    return editOffer(ctx, params.offerId, body, requestId)
  },
)

export const DELETE = defineRoute(
  deleteOfferContract,
  async ({ ctx, params, requestId }) => {
    return removeOffer(ctx, params.offerId, requestId)
  },
)
