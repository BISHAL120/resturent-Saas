import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  listReviewsQuery,
  moderateReviewBody,
  reviewOrderParams,
  reviewParams,
  storefrontReviewsQuery,
  submitReviewBody,
} from "./reviews.contracts"
import {
  getStorefrontReviews,
  listReviewPage,
  moderateReview,
  submitReview,
} from "./reviews.service"

export const submitReviewController: Controller<
  z.infer<typeof submitReviewBody>,
  unknown,
  z.infer<typeof reviewOrderParams>
> = async ({ ctx, params, body, request }) =>
  submitReview(
    ctx,
    params.reference,
    body,
    request.get("x-order-token") ?? undefined,
  )

export const storefrontReviewsController: Controller<
  unknown,
  z.infer<typeof storefrontReviewsQuery>
> = async ({ ctx, query }) => getStorefrontReviews(ctx, query.limit)

export const listReviewsController: Controller<
  unknown,
  z.infer<typeof listReviewsQuery>
> = async ({ ctx, query }) => listReviewPage(ctx, query)

export const moderateReviewController: Controller<
  z.infer<typeof moderateReviewBody>,
  unknown,
  z.infer<typeof reviewParams>
> = async ({ ctx, params, body, requestId }) =>
  moderateReview(ctx, params.reviewId, body.status, requestId)
