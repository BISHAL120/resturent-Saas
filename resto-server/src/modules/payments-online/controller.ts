import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"
import type {
  PlatformHandler,
  PlatformRouteInput,
} from "@/core/http/platform-route"
import { AppError } from "@/lib/platform/errors"

import { parseBodyObject } from "./http"
import {
  getOnlinePayment,
  getPaymentOptions,
  handlePaddleWebhook,
  handleUddoktaReturn,
  handleUddoktaWebhook,
  startOnlinePayment,
} from "./service"
import {
  onlinePaymentAttemptParams,
  onlinePaymentReferenceParams,
} from "./contracts"
import {
  attemptIdFromMetadata,
  firstString,
  isRecord,
  metadataOf,
  orderIdFromMetadata,
  WebhookVerificationError,
} from "./types"

function customerFields(body: unknown): {
  name?: string
  email?: string
  phone?: string
} {
  if (!isRecord(body)) return {}
  const name = firstString(body.name, body.customerName)
  const email = firstString(body.email, body.customerEmail)
  const phone = firstString(body.phone, body.customerPhone)
  return { name, email, phone }
}

export const paymentOptionsController: Controller = async ({ ctx }) =>
  getPaymentOptions(ctx)

export const startOnlinePaymentController: Controller<
  unknown,
  unknown,
  z.infer<typeof onlinePaymentReferenceParams>
> = async ({ ctx, params, request }) =>
  startOnlinePayment(
    ctx,
    params.reference,
    request.get("x-order-token") ?? undefined,
    customerFields(request.body),
  )

export const onlinePaymentStatusController: Controller<
  unknown,
  unknown,
  z.infer<typeof onlinePaymentAttemptParams>
> = async ({ ctx, params, request }) =>
  getOnlinePayment(
    ctx,
    params.reference,
    params.attemptId,
    request.get("x-order-token") ?? undefined,
  )

function rawBody(body: unknown): Buffer {
  if (Buffer.isBuffer(body)) return body
  if (typeof body === "string") return Buffer.from(body)
  if (body === undefined || body === null) return Buffer.alloc(0)
  return Buffer.from(JSON.stringify(body))
}

function webhookError(error: unknown): never {
  if (error instanceof WebhookVerificationError) {
    throw new AppError("VALIDATION_ERROR", error.message)
  }
  throw error
}

export const paddleWebhookController: PlatformHandler = async ({
  request,
}: PlatformRouteInput) => {
  try {
    const ack = await handlePaddleWebhook(request.headers, rawBody(request.body))
    return { received: true, duplicate: ack.duplicate, result: ack.result }
  } catch (error) {
    return webhookError(error)
  }
}

export const uddoktapayWebhookController: PlatformHandler = async ({
  request,
}: PlatformRouteInput) => {
  try {
    const ack = await handleUddoktaWebhook(
      request.headers,
      rawBody(request.body),
    )
    return { received: true, duplicate: ack.duplicate, result: ack.result }
  } catch (error) {
    return webhookError(error)
  }
}

function returnBody(body: unknown): Record<string, unknown> {
  if (Buffer.isBuffer(body)) return parseBodyObject(body)
  return isRecord(body) ? body : {}
}

function returnPayload(request: PlatformRouteInput["request"]) {
  const query = request.query as Record<string, unknown>
  const body = returnBody(request.body)
  const metadata = metadataOf(body.metadata ?? query.metadata)
  return {
    attemptId: firstString(
      query.attempt_id,
      body.attempt_id,
      attemptIdFromMetadata(metadata),
    ),
    invoiceId: firstString(
      query.invoice_id,
      body.invoice_id,
      query.payment_id,
      body.payment_id,
    ),
    orderId: firstString(
      query.order_id,
      body.order_id,
      orderIdFromMetadata(metadata),
    ),
  }
}

export const uddoktapayReturnController: PlatformHandler = async ({
  request,
  response,
}: PlatformRouteInput) => {
  const result = await handleUddoktaReturn(returnPayload(request))

  if (result.publicBaseUrl) {
    const base = result.publicBaseUrl.replace(/\/+$/, "")
    const target =
      base +
      "/tenant/" +
      result.slug +
      "/orders/" +
      encodeURIComponent(result.reference) +
      "?payment=" +
      result.status
    response.redirect(302, target)
    return null
  }

  return {
    status: result.status,
    attemptId: result.attemptId,
    reference: result.reference,
  }
}
