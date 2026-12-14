/**
 * Online payment service.
 *
 * The order is only marked paid from:
 *   - a Paddle webhook whose signature verified against the raw body, or
 *   - an UddoktaPay Verify Payment API success whose amount matches the attempt.
 *
 * Redirects and unsigned webhook payloads only trigger verification, they never
 * change money on their own.
 */
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordEvent } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { toJsonValue } from "@/lib/platform/idempotency"
import { orderTokenMatches } from "@/lib/platform/order-token"
import { defaultBranchFor } from "@/modules/floor"
import { notifyGuest } from "@/modules/messaging"
import {
  balanceOf,
  captureOnlinePaymentInTx,
  publishOrderPaymentStatus,
  sumsForOrder,
} from "@/modules/payments"

import {
  createAttempt,
  findAttemptById,
  findAttemptByProviderRef,
  findAttemptContext,
  findAttemptForOrder,
  findLatestAttemptForOrder,
  findOrderForOnlinePayment,
  findPaymentEvent,
  findReusableAttempt,
  updateAttempt,
  upsertPaymentEvent,
  type PaymentAttemptRow,
} from "./repository"
import {
  describePaymentOptions,
  paymentsConfig,
  providerById,
  providerForCurrency,
} from "./registry"
import {
  attemptIdFromMetadata,
  isRecord,
  orderIdFromMetadata,
  organizationIdFromMetadata,
  type NormalizedWebhook,
  type PaymentCurrency,
  type PaymentProviderId,
  type PaymentsConfig,
  type ProviderAttempt,
  type ProviderStatus,
} from "./types"

export type OnlinePaymentView = {
  attemptId: string
  provider: string
  checkoutUrl: string | null
  status: string
  amountMinor: number
  currency: string
  paidAt: Date | null
}

export type WebhookAck = { result: string; duplicate: boolean }

export type UddoktaReturnResult = {
  status: "paid" | "pending" | "failed"
  attemptId: string
  reference: string
  slug: string
  publicBaseUrl: string
}

function toView(attempt: PaymentAttemptRow): OnlinePaymentView {
  return {
    attemptId: attempt.id,
    provider: attempt.provider,
    checkoutUrl: attempt.checkoutUrl,
    status: attempt.status,
    amountMinor: attempt.amountMinor,
    currency: attempt.currency,
    paidAt: attempt.paidAt,
  }
}

function toProviderAttempt(attempt: PaymentAttemptRow): ProviderAttempt {
  return {
    id: attempt.id,
    organizationId: attempt.organizationId,
    orderId: attempt.orderId,
    providerRef: attempt.providerRef,
    amountMinor: attempt.amountMinor,
    currency: attempt.currency as PaymentCurrency,
    metadata: isRecord(attempt.metadata) ? attempt.metadata : {},
  }
}

function amountMatches(
  attempt: PaymentAttemptRow,
  amountMinor: number | undefined,
  currency: PaymentCurrency | undefined,
): boolean {
  if (amountMinor === undefined || amountMinor <= 0) return false
  if (!currency) return false
  if (amountMinor !== attempt.amountMinor) return false
  return currency === (attempt.currency as PaymentCurrency)
}

function metadataMatches(
  attempt: PaymentAttemptRow,
  metadata: Record<string, unknown>,
): boolean {
  const orderId = orderIdFromMetadata(metadata)
  if (orderId && orderId !== attempt.orderId) return false
  const attemptId = attemptIdFromMetadata(metadata)
  if (attemptId && attemptId !== attempt.id) return false
  const organizationId = organizationIdFromMetadata(metadata)
  if (organizationId && organizationId !== attempt.organizationId) return false
  return true
}

async function setPendingReview(attempt: PaymentAttemptRow): Promise<void> {
  await prisma.paymentAttempt.updateMany({
    where: { id: attempt.id, status: "pending" },
    data: { status: "pending_review" },
  })
}

async function recordResult(input: {
  provider: string
  event: NormalizedWebhook
  attemptId?: string | null
  result: string
}): Promise<void> {
  await upsertPaymentEvent({
    provider: input.provider,
    eventId: input.event.eventId,
    eventType: input.event.eventType,
    attemptId: input.attemptId ?? null,
    payload: toJsonValue(input.event.payload),
    result: input.result,
  })
}

/**
 * Mark an attempt paid and write the ledger row in one transaction. The ledger
 * reference is derived from the attempt, so concurrent/duplicate callbacks are
 * harmless even if the attempt check races.
 */
async function finalizePaid(
  attemptId: string,
  providerRef: string | null,
  event?: {
    provider: string
    eventId: string
    eventType: string
    payload: unknown
  },
): Promise<void> {
  const result = await prisma.$transaction(
    async (tx) => {
      const attempt = await tx.paymentAttempt.findUnique({
        where: { id: attemptId },
        select: {
          id: true,
          organizationId: true,
          orderId: true,
          provider: true,
          providerRef: true,
          status: true,
          amountMinor: true,
          currency: true,
        },
      })
      if (!attempt) return null

      let newlyPaid = false
      if (attempt.status !== "paid") {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: "paid",
            paidAt: new Date(),
            providerRef: providerRef ?? attempt.providerRef,
          },
        })
        await captureOnlinePaymentInTx(tx, {
          organizationId: attempt.organizationId,
          orderId: attempt.orderId,
          attemptId: attempt.id,
          amountMinor: attempt.amountMinor,
        })
        await recordEvent(tx, {
          organizationId: attempt.organizationId,
          type: "payment.online.paid",
          aggregateType: "Order",
          aggregateId: attempt.orderId,
          payload: {
            attemptId: attempt.id,
            provider: attempt.provider,
            amountMinor: attempt.amountMinor,
          },
        })
        newlyPaid = true
      }

      if (event) {
        await tx.paymentEvent.upsert({
          where: {
            provider_eventId: {
              provider: event.provider,
              eventId: event.eventId,
            },
          },
          create: {
            provider: event.provider,
            eventId: event.eventId,
            eventType: event.eventType,
            attemptId: attempt.id,
            payload: toJsonValue(event.payload),
            result: "paid",
          },
          update: {},
        })
      }

      return {
        organizationId: attempt.organizationId,
        orderId: attempt.orderId,
        provider: attempt.provider,
        amountMinor: attempt.amountMinor,
        currency: attempt.currency,
        newlyPaid,
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  )

  if (result?.newlyPaid) {
    await publishOrderPaymentStatus(result.organizationId, result.orderId, {
      provider: result.provider,
      attemptStatus: "paid",
    })
    void notifyGuest({
      organizationId: result.organizationId,
      event: "payment-receipt:" + attemptId,
      template: "payment_receipt",
      orderId: result.orderId,
      data: {
        amountMinor: result.amountMinor,
        currency: result.currency,
        method: "online",
      },
    })
  }
}

async function locateAttempt(input: {
  provider: PaymentProviderId
  attemptId?: string
  providerRef?: string | null
  orderId?: string
  organizationId?: string
}): Promise<PaymentAttemptRow | null> {
  let attempt: PaymentAttemptRow | null = null

  if (input.attemptId) {
    attempt = await prisma.paymentAttempt.findUnique({
      where: { id: input.attemptId },
      select: {
        id: true,
        organizationId: true,
        orderId: true,
        provider: true,
        providerRef: true,
        status: true,
        amountMinor: true,
        currency: true,
        checkoutUrl: true,
        customerEmail: true,
        customerName: true,
        metadata: true,
        expiresAt: true,
        paidAt: true,
        createdAt: true,
        updatedAt: true,
      },
    })
  }
  if (!attempt && input.providerRef) {
    attempt = await findAttemptByProviderRef(input.provider, input.providerRef)
  }
  if (!attempt && input.orderId) {
    attempt = await findLatestAttemptForOrder(
      input.provider,
      input.orderId,
      input.organizationId,
    )
  }

  if (!attempt) return null
  if (attempt.provider !== input.provider) return null
  if (input.organizationId && attempt.organizationId !== input.organizationId) {
    return null
  }
  return attempt
}

export async function getPaymentOptions(ctx: ApiContext): Promise<{
  onlineEnabled: boolean
  provider: string | null
  currency: string
}> {
  const branch = await defaultBranchFor(ctx.tenant.id)
  return describePaymentOptions(branch.currency as PaymentCurrency)
}

export async function startOnlinePayment(
  ctx: ApiContext,
  reference: string,
  token: string | undefined,
  input: { name?: string; email?: string; phone?: string },
): Promise<OnlinePaymentView> {
  const order = await findOrderForOnlinePayment(ctx.tenant.id, reference)
  if (!order || !orderTokenMatches(order.guestTokenHash, token)) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }
  if (order.status === "cancelled") {
    throw new AppError("STATE_CONFLICT", "This order can no longer be paid.")
  }

  const sums = await sumsForOrder(ctx.tenant.id, order.id)
  const balance = balanceOf(order.totalMinor, sums.netPaidMinor)
  if (order.paymentStatus === "paid" || balance <= 0) {
    throw new AppError("STATE_CONFLICT", "This order is already settled.")
  }

  const currency = order.currency as PaymentCurrency
  const config = paymentsConfig()
  const provider = providerForCurrency(currency, config)
  if (!provider) {
    throw new AppError(
      "PAYMENT_PROVIDER_UNAVAILABLE",
      "Online payments are not available for this order's currency.",
    )
  }

  const reusable = await findReusableAttempt({
    organizationId: ctx.tenant.id,
    orderId: order.id,
    provider: provider.id,
    amountMinor: balance,
  })
  if (reusable) return toView(reusable)

  const publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, "")
  const attempt = await createAttempt({
    organizationId: ctx.tenant.id,
    orderId: order.id,
    provider: provider.id,
    status: "pending",
    amountMinor: balance,
    currency,
    customerEmail: input.email?.trim() || null,
    customerName: input.name?.trim() || order.guestName || null,
    metadata: {
      order_id: order.id,
      reference: order.publicReference,
    },
    expiresAt: new Date(Date.now() + 30 * 60_000),
  })

  const returnUrl =
    publicBaseUrl +
    "/api/v1/payments/return/uddoktapay?attempt_id=" +
    encodeURIComponent(attempt.id)
  const webhookUrl =
    publicBaseUrl + "/api/v1/payments/webhooks/" + provider.id
  const cancelUrl =
    publicBaseUrl +
    "/tenant/" +
    order.organization.slug +
    "/orders/" +
    encodeURIComponent(order.publicReference) +
    "?payment=failed"

  let checkout
  try {
    checkout = await provider.createCheckout(
      {
        organizationId: ctx.tenant.id,
        orderId: order.id,
        orderReference: order.publicReference,
        attemptId: attempt.id,
        amountMinor: balance,
        currency,
        customerName: input.name?.trim() || order.guestName || null,
        customerEmail: input.email?.trim() || null,
        customerPhone: input.phone?.trim() || order.guestPhone || null,
        returnUrl,
        cancelUrl,
        webhookUrl,
      },
      config,
    )
  } catch {
    await updateAttempt(ctx.tenant.id, attempt.id, { status: "failed" })
    throw new AppError("INTERNAL", "Could not start the online payment.")
  }

  const updated = await updateAttempt(ctx.tenant.id, attempt.id, {
    providerRef: checkout.providerRef ?? null,
    checkoutUrl: checkout.checkoutUrl,
  })
  return toView(updated ?? attempt)
}

async function refreshUddoktaAttempt(
  attempt: PaymentAttemptRow,
): Promise<PaymentAttemptRow> {
  const config = paymentsConfig()
  const provider = providerById("uddoktapay")
  if (!attempt.providerRef || !provider.fetchStatus) return attempt

  let status: ProviderStatus | null
  try {
    status = await provider.fetchStatus(toProviderAttempt(attempt), config)
  } catch {
    status = null
  }
  if (!status) return attempt
  if (status.metadata && !metadataMatches(attempt, status.metadata)) {
    return (await findAttemptById(attempt.organizationId, attempt.id)) ?? attempt
  }

  if (status.outcome === "paid") {
    if (!amountMatches(attempt, status.amountMinor, status.currency)) {
      await setPendingReview(attempt)
      return (await findAttemptById(attempt.organizationId, attempt.id)) ?? attempt
    }
    await finalizePaid(attempt.id, status.providerRef ?? attempt.providerRef)
    return (await findAttemptById(attempt.organizationId, attempt.id)) ?? attempt
  }

  if (status.outcome === "failed" || status.outcome === "cancelled") {
    await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { in: ["pending", "pending_review"] } },
      data: { status: status.outcome },
    })
    void publishOrderPaymentStatus(attempt.organizationId, attempt.orderId, {
      provider: "uddoktapay",
      attemptStatus: status.outcome,
    })
    return (await findAttemptById(attempt.organizationId, attempt.id)) ?? attempt
  }

  return attempt
}

export async function getOnlinePayment(
  ctx: ApiContext,
  reference: string,
  attemptId: string,
  token: string | undefined,
): Promise<OnlinePaymentView> {
  const order = await findOrderForOnlinePayment(ctx.tenant.id, reference)
  if (!order || !orderTokenMatches(order.guestTokenHash, token)) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }

  let attempt = await findAttemptForOrder(ctx.tenant.id, order.id, attemptId)
  if (!attempt) throw new AppError("NOT_FOUND", "Payment attempt not found.")

  if (attempt.status === "pending" && attempt.provider === "uddoktapay") {
    attempt = await refreshUddoktaAttempt(attempt)
  }
  return toView(attempt)
}

export async function handlePaddleWebhook(
  headers: Record<string, string | string[] | undefined>,
  rawBody: Buffer,
): Promise<WebhookAck> {
  const config = paymentsConfig()
  const provider = providerById("paddle")
  const event = await provider.verifyWebhook(headers, rawBody, config)

  const existing = await findPaymentEvent("paddle", event.eventId)
  if (existing) return { result: existing.result, duplicate: true }

  const attempt = await locateAttempt({
    provider: "paddle",
    attemptId: event.customData.attemptId,
    providerRef: event.providerRef,
    organizationId: event.customData.organizationId,
  })
  if (!attempt) {
    await recordResult({
      provider: "paddle",
      event,
      result: "attempt_not_found",
    })
    return { result: "attempt_not_found", duplicate: false }
  }

  // The signature proves Paddle sent it, but still require the custom_data
  // order (and organisation when present) to identify this attempt's order.
  const orderMatches =
    event.customData.orderId === attempt.orderId &&
    (!event.customData.organizationId ||
      event.customData.organizationId === attempt.organizationId)
  if (!orderMatches) {
    await setPendingReview(attempt)
    await recordResult({
      provider: "paddle",
      event,
      attemptId: attempt.id,
      result: "rejected_mismatch",
    })
    return { result: "rejected_mismatch", duplicate: false }
  }

  if (event.outcome === "ignored") {
    await recordResult({
      provider: "paddle",
      event,
      attemptId: attempt.id,
      result: "ignored",
    })
    return { result: "ignored", duplicate: false }
  }

  // Paid is terminal: a later failed/cancelled event must not regress it.
  if (attempt.status === "paid") {
    const result =
      event.outcome === "paid" ? "duplicate_paid" : "ignored_terminal"
    await recordResult({
      provider: "paddle",
      event,
      attemptId: attempt.id,
      result,
    })
    return { result, duplicate: false }
  }

  if (event.outcome === "paid") {
    if (!amountMatches(attempt, event.amountMinor, event.currency)) {
      await setPendingReview(attempt)
      await recordResult({
        provider: "paddle",
        event,
        attemptId: attempt.id,
        result: "rejected_mismatch",
      })
      return { result: "rejected_mismatch", duplicate: false }
    }
    await finalizePaid(attempt.id, event.providerRef, {
      provider: "paddle",
      eventId: event.eventId,
      eventType: event.eventType,
      payload: event.payload,
    })
    return { result: "paid", duplicate: false }
  }

  await prisma.paymentAttempt.updateMany({
    where: { id: attempt.id, status: { in: ["pending", "pending_review"] } },
    data: { status: event.outcome === "failed" ? "failed" : "cancelled" },
  })
  void publishOrderPaymentStatus(attempt.organizationId, attempt.orderId, {
    provider: "paddle",
    attemptStatus: event.outcome,
  })
  await recordResult({
    provider: "paddle",
    event,
    attemptId: attempt.id,
    result: event.outcome,
  })
  return { result: event.outcome, duplicate: false }
}

export async function handleUddoktaWebhook(
  headers: Record<string, string | string[] | undefined>,
  rawBody: Buffer,
): Promise<WebhookAck> {
  const config = paymentsConfig()
  const provider = providerById("uddoktapay")
  const event = await provider.verifyWebhook(headers, rawBody, config)

  const existing = await findPaymentEvent("uddoktapay", event.eventId)
  if (existing) return { result: existing.result, duplicate: true }

  const attempt = await locateAttempt({
    provider: "uddoktapay",
    attemptId: event.customData.attemptId,
    providerRef: event.providerRef,
    orderId: event.customData.orderId,
    organizationId: event.customData.organizationId,
  })
  if (!attempt) {
    await recordResult({
      provider: "uddoktapay",
      event,
      result: "attempt_not_found",
    })
    return { result: "attempt_not_found", duplicate: false }
  }

  const invoiceId = attempt.providerRef ?? event.providerRef ?? null
  const result = await verifyUddokta(attempt, invoiceId, config, event)
  return { result, duplicate: false }
}

async function verifyUddokta(
  attempt: PaymentAttemptRow,
  invoiceId: string | null,
  config: PaymentsConfig,
  event?: NormalizedWebhook,
): Promise<string> {
  if (attempt.status === "paid") {
    if (event) {
      await recordResult({
        provider: "uddoktapay",
        event,
        attemptId: attempt.id,
        result: "duplicate_paid",
      })
    }
    return "duplicate_paid"
  }

  // Bind the invoice id the first time it is seen so later status polls and
  // returns can verify without trusting payload metadata.
  if (invoiceId && !attempt.providerRef) {
    await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, providerRef: null },
      data: { providerRef: invoiceId },
    })
  }

  const provider = providerById("uddoktapay")
  let status: ProviderStatus | null = null
  if (invoiceId && provider.fetchStatus) {
    try {
      status = await provider.fetchStatus(
        toProviderAttempt({ ...attempt, providerRef: invoiceId }),
        config,
      )
    } catch {
      status = null
    }
  }

  // No verify endpoint, network/5xx, unknown status: never pay from the payload.
  if (!status || status.outcome === "ignored") {
    await setPendingReview(attempt)
    if (event) {
      await recordResult({
        provider: "uddoktapay",
        event,
        attemptId: attempt.id,
        result: "pending_review",
      })
    }
    return "pending_review"
  }

  if (status.metadata && !metadataMatches(attempt, status.metadata)) {
    await setPendingReview(attempt)
    if (event) {
      await recordResult({
        provider: "uddoktapay",
        event,
        attemptId: attempt.id,
        result: "rejected_mismatch",
      })
    }
    return "rejected_mismatch"
  }

  if (status.outcome === "paid") {
    if (!amountMatches(attempt, status.amountMinor, status.currency)) {
      await setPendingReview(attempt)
      if (event) {
        await recordResult({
          provider: "uddoktapay",
          event,
          attemptId: attempt.id,
          result: "rejected_mismatch",
        })
      }
      return "rejected_mismatch"
    }
    await finalizePaid(
      attempt.id,
      status.providerRef ?? invoiceId,
      event
        ? {
            provider: "uddoktapay",
            eventId: event.eventId,
            eventType: event.eventType,
            payload: event.payload,
          }
        : undefined,
    )
    return "paid"
  }

  if (status.outcome === "failed" || status.outcome === "cancelled") {
    await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { in: ["pending", "pending_review"] } },
      data: { status: status.outcome },
    })
    void publishOrderPaymentStatus(attempt.organizationId, attempt.orderId, {
      provider: "uddoktapay",
      attemptStatus: status.outcome,
    })
    if (event) {
      await recordResult({
        provider: "uddoktapay",
        event,
        attemptId: attempt.id,
        result: status.outcome,
      })
    }
    return status.outcome
  }

  await setPendingReview(attempt)
  if (event) {
    await recordResult({
      provider: "uddoktapay",
      event,
      attemptId: attempt.id,
      result: "pending_review",
    })
  }
  return "pending_review"
}

export async function handleUddoktaReturn(input: {
  attemptId?: string
  invoiceId?: string
  orderId?: string
}): Promise<UddoktaReturnResult> {
  const config = paymentsConfig()
  const attempt = await locateAttempt({
    provider: "uddoktapay",
    attemptId: input.attemptId,
    providerRef: input.invoiceId,
    orderId: input.orderId,
  })
  if (!attempt) throw new AppError("NOT_FOUND", "Payment attempt not found.")

  const invoiceId = attempt.providerRef ?? input.invoiceId ?? null
  await verifyUddokta(attempt, invoiceId, config)

  const context = await findAttemptContext(attempt.organizationId, attempt.id)
  if (!context) throw new AppError("NOT_FOUND", "Payment attempt not found.")

  const status: UddoktaReturnResult["status"] =
    context.status === "paid"
      ? "paid"
      : context.status === "failed" || context.status === "cancelled"
        ? "failed"
        : "pending"

  return {
    status,
    attemptId: context.id,
    reference: context.order.publicReference,
    slug: context.organization.slug,
    publicBaseUrl: config.publicBaseUrl,
  }
}
