import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  listReviewsContract,
  moderateReviewContract,
  storefrontReviewsContract,
  submitReviewContract,
} from "./reviews.contracts"
import {
  listReviewsController,
  moderateReviewController,
  storefrontReviewsController,
  submitReviewController,
} from "./reviews.controller"

export const reviewsRouter = Router()

reviewsRouter.post(
  "/api/v1/storefront/orders/:reference/review",
  defineRoute(submitReviewContract, submitReviewController),
)
reviewsRouter.get(
  "/api/v1/storefront/reviews",
  defineRoute(storefrontReviewsContract, storefrontReviewsController),
)
reviewsRouter.get(
  "/api/v1/admin/reviews",
  defineRoute(listReviewsContract, listReviewsController),
)
reviewsRouter.patch(
  "/api/v1/admin/reviews/:reviewId",
  defineRoute(moderateReviewContract, moderateReviewController),
)
