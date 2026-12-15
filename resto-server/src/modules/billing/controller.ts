import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"
import type {
  PlatformHandler,
  PlatformRouteInput,
} from "@/core/http/platform-route"
import { AppError } from "@/lib/platform/errors"

import { checkoutBody } from "./contracts"
import { parseBodyObject } from "./http"
import {
  cancelSubscription,
  getBillingOverview,
  listPlans,
  startCheckout,
} from "./service"
import {
  handlePaddleWebhook,
  handleUddoktaReturn,
  handleUddoktaWebhook,
} from "./webhooks"
import {
  firstString,
  isRecord,
  metadataOf,
  WebhookVerificationError,
} from "./types"

export const billingPlansController: Controller = async () => listPlans()

export const billingSubscriptionController: Controller = async ({ ctx }) =>
  getBillingOverview(ctx)

export const billingCheckoutController: Controller<
  unknown,
  unknown,
  unknown
> = async ({ ctx, body }) =>
  startCheckout(ctx, body as z.infer<typeof checkoutBody>)

export const billingCancelController: Controller = async ({ ctx }) =>
  cancelSubscription(ctx)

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
    const ack = await handlePaddleWebhook(
      request.headers,
      rawBody(request.body),
    )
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

export const uddoktapayReturnController: PlatformHandler = async ({
  request,
  response,
}: PlatformRouteInput) => {
  const query = request.query as Record<string, unknown>
  const body = returnBody(request.body)
  const metadata = metadataOf(body.metadata ?? query.metadata)

  const result = await handleUddoktaReturn({
    invoiceId: firstString(
      query.billing_invoice_id,
      body.billing_invoice_id,
      metadata.invoice_id,
      metadata.invoiceId,
    ),
    providerRef: firstString(
      query.invoice_id,
      body.invoice_id,
      query.payment_id,
      body.payment_id,
    ),
  })

  if (result.returnUrl) {
    const base = result.returnUrl.replace(/\/+$/, "")
    const separator = base.includes("?") ? "&" : "?"
    response.redirect(
      302,
      base + separator + "billing=" + result.status,
    )
    return null
  }

  return {
    status: result.status,
    invoiceId: result.invoiceId,
  }
}
