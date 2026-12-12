import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"
import {
  adminPaymentsContract,
  capturePaymentContract,
  managerPaymentsContract,
  orderPaymentsContract,
  refundContract,
} from "./payments.contracts"
import {
  capturePaymentController,
  getOrderPaymentsController,
  listPaymentsController,
  refundPaymentController,
} from "./payments.controller"

export const paymentsRouter = Router()

paymentsRouter.get(
  "/api/v1/waiter/orders/:orderId/payments",
  defineRoute(orderPaymentsContract, getOrderPaymentsController),
)
paymentsRouter.post(
  "/api/v1/waiter/orders/:orderId/payments",
  defineRoute(capturePaymentContract, capturePaymentController),
)
paymentsRouter.get(
  "/api/v1/manager/payments",
  defineRoute(managerPaymentsContract, listPaymentsController),
)
paymentsRouter.get(
  "/api/v1/admin/payments",
  defineRoute(adminPaymentsContract, listPaymentsController),
)
paymentsRouter.post(
  "/api/v1/admin/payments/:paymentId/refund",
  defineRoute(refundContract, refundPaymentController),
)
