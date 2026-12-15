import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import { definePlatformRoute } from "@/core/http/platform-route"

import {
  billingCancelContract,
  billingCheckoutContract,
  billingPlansContract,
  billingSubscriptionContract,
  paddleWebhookContract,
  uddoktapayReturnGetContract,
  uddoktapayReturnPostContract,
  uddoktapayWebhookContract,
} from "./contracts"
import {
  billingCancelController,
  billingCheckoutController,
  billingPlansController,
  billingSubscriptionController,
  paddleWebhookController,
  uddoktapayReturnController,
  uddoktapayWebhookController,
} from "./controller"

/** Tenant-scoped owner billing routes (Admin role, org from the session). */
export const billingRouter = Router()

billingRouter.get(
  "/api/v1/admin/billing/plans",
  defineRoute(billingPlansContract, billingPlansController),
)
billingRouter.get(
  "/api/v1/admin/billing/subscription",
  defineRoute(billingSubscriptionContract, billingSubscriptionController),
)
billingRouter.post(
  "/api/v1/admin/billing/checkout",
  defineRoute(billingCheckoutContract, billingCheckoutController),
)
billingRouter.post(
  "/api/v1/admin/billing/cancel",
  defineRoute(billingCancelContract, billingCancelController),
)

/**
 * Platform routes: provider callbacks reach the apex host, carry raw bodies and
 * have no tenant/session/origin context.
 */
export const billingPlatformRouter = Router()

billingPlatformRouter.post(
  "/api/v1/payments/webhooks/paddle",
  definePlatformRoute(paddleWebhookContract, paddleWebhookController),
)
billingPlatformRouter.post(
  "/api/v1/payments/webhooks/uddoktapay",
  definePlatformRoute(uddoktapayWebhookContract, uddoktapayWebhookController),
)
billingPlatformRouter.post(
  "/api/v1/payments/return/uddoktapay",
  definePlatformRoute(uddoktapayReturnPostContract, uddoktapayReturnController),
)
billingPlatformRouter.get(
  "/api/v1/payments/return/uddoktapay",
  definePlatformRoute(uddoktapayReturnGetContract, uddoktapayReturnController),
)
