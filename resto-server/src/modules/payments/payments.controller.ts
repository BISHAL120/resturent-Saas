import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import {
  capturePayment,
  getOrderPayments,
  listPaymentPage,
  refundPayment,
} from "./payments.service"
import {
  capturePaymentBody,
  listPaymentsQuery,
  orderIdParams,
  paymentParams,
  refundBody,
} from "./payments.contracts"

export const getOrderPaymentsController: Controller<
  unknown,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params }) => getOrderPayments(ctx, params.orderId)

export const capturePaymentController: Controller<
  z.infer<typeof capturePaymentBody>,
  unknown,
  z.infer<typeof orderIdParams>
> = async ({ ctx, params, body, request, requestId }) =>
  capturePayment(
    ctx,
    params.orderId,
    body,
    request.get("idempotency-key")?.trim(),
    requestId,
  )

export const listPaymentsController: Controller<
  unknown,
  z.infer<typeof listPaymentsQuery>
> = async ({ ctx, query }) => listPaymentPage(ctx, query)

export const refundPaymentController: Controller<
  z.infer<typeof refundBody>,
  unknown,
  z.infer<typeof paymentParams>
> = async ({ ctx, params, body, request, requestId }) =>
  refundPayment(
    ctx,
    params.paymentId,
    body,
    request.get("idempotency-key")?.trim(),
    requestId,
  )
