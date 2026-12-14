import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import { definePlatformRoute } from "@/core/http/platform-route"

import {
  onlinePaymentStatusContract,
  paddleWebhookContract,
  startOnlinePaymentContract,
  storefrontPaymentOptionsContract,
  uddoktapayReturnGetContract,
  uddoktapayReturnPostContract,
  uddoktapayWebhookContract,
} from "./contracts"
import {
  onlinePaymentStatusController,
  paddleWebhookController,
  paymentOptionsController,
  startOnlinePaymentController,
  uddoktapayReturnController,
  uddoktapayWebhookController,
} from "./controller"

/** Tenant-scoped guest routes (host required, tracking token). */
export const onlinePaymentsRouter = Router()

onlinePaymentsRouter.get(
  "/api/v1/storefront/payment-options",
  defineRoute(storefrontPaymentOptionsContract, paymentOptionsController),
)
onlinePaymentsRouter.post(
  "/api/v1/storefront/orders/:reference/payments/online",
  defineRoute(startOnlinePaymentContract, startOnlinePaymentController),
)
onlinePaymentsRouter.get(
  "/api/v1/storefront/orders/:reference/payments/online/:attemptId",
  defineRoute(onlinePaymentStatusContract, onlinePaymentStatusController),
)

/**
 * Platform routes: provider callbacks reach the apex host, carry raw bodies and
 * have no tenant/session/origin context.
 */
export const paymentsPlatformRouter = Router()

paymentsPlatformRouter.post(
  "/api/v1/payments/webhooks/paddle",
  definePlatformRoute(paddleWebhookContract, paddleWebhookController),
)
paymentsPlatformRouter.post(
  "/api/v1/payments/webhooks/uddoktapay",
  definePlatformRoute(uddoktapayWebhookContract, uddoktapayWebhookController),
)
paymentsPlatformRouter.post(
  "/api/v1/payments/return/uddoktapay",
  definePlatformRoute(uddoktapayReturnPostContract, uddoktapayReturnController),
)
paymentsPlatformRouter.get(
  "/api/v1/payments/return/uddoktapay",
  definePlatformRoute(uddoktapayReturnGetContract, uddoktapayReturnController),
)
