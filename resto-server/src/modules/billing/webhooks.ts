/**
 * Subscription webhook processing.
 *
 * Paid only comes from:
 *   - a Paddle webhook whose signature verified against the raw body, or
 *   - an UddoktaPay Verify Payment API success whose amount matches the invoice.
 *
 * Redirects and unsigned payloads only trigger verification. Unknown or
 * mismatched events are recorded and never change subscription state.
 */
import { Prisma, type SubscriptionStatus } from "@prisma/client"

import { logger } from "@/core/logging/logger"
import { prisma } from "@/lib/prisma"
import { toJsonValue } from "@/lib/platform/idempotency"

import { billingConfig, providerById } from "./registry"
import { getPlan, graceDaysFor, normalizePlanKey } from "./plans"
import { addDays, addInterval, laterOf } from "./periods"
import {
  createInvoice,
  findEvent,
  findInvoiceById,
  findInvoiceByProviderRef,
  findLatestPendingInvoice,
  findLatestSubscription,
  findSubscriptionById,
  findSubscriptionByProviderRef,
  recordEvent,
  type InvoiceRow,
  type SubscriptionRow,
} from "./repository"
import {
  firstString,
  WebhookVerificationError,
  type NormalizedWebhook,
  type PaymentCurrency,
  type PaymentProviderId,
  type ProviderInvoice,
  type ProviderStatus,
} from "./types"
import { AppError } from "@/lib/platform/errors"

export type WebhookAck = { result: string; duplicate: boolean }

export type UddoktaReturnResult = {
  status: "paid" | "pending" | "failed"
  invoiceId: string
  returnUrl: string
}

function masked(value: string | null | undefined): string | null {
  if (!value) return null
  if (value.length <= 8) return "***"
  return value.slice(0, 4) + "…" + value.slice(-4)
}

function logRejected(
  provider: string,
  event: Pick<NormalizedWebhook, "eventId" | "eventType">,
  reason: string,
): void {
  logger.warn(
    {
      provider,
      eventType: event.eventType,
      eventId: masked(event.eventId),
      reason,
    },
    "billing webhook rejected",
  )
}

function orgMatches(event: NormalizedWebhook, organizationId: string): boolean {
  return (
    !event.customData.organizationId ||
    event.customData.organizationId === organizationId
  )
}

function planMatches(event: NormalizedWebhook, invoice: InvoiceRow): boolean {
  if (
    event.customData.planKey &&
    normalizePlanKey(event.customData.planKey) !== invoice.planKey
  ) {
    return false
  }
  if (event.customData.interval && event.customData.interval !== invoice.interval) {
    return false
  }
  return true
}

function amountMatches(
  event: NormalizedWebhook,
  invoice: InvoiceRow,
): boolean {
  if (event.amountMinor === undefined || event.amountMinor <= 0) return false
  if (!event.currency) return false
  return (
    event.amountMinor === invoice.amountMinor &&
    event.currency === (invoice.currency as PaymentCurrency)
  )
}

async function record(
  provider: string,
  event: NormalizedWebhook | null,
  result: string,
  ids: {
    organizationId?: string | null
    subscriptionId?: string | null
    invoiceId?: string | null
  } = {},
  db?: Prisma.TransactionClient,
): Promise<void> {
  if (!event) return
  await recordEvent(
    {
      provider,
      eventId: event.eventId,
      eventType: event.eventType,
      organizationId:
        ids.organizationId ?? event.customData.organizationId ?? null,
      subscriptionId: ids.subscriptionId ?? null,
      invoiceId: ids.invoiceId ?? null,
      payload: toJsonValue(event.payload),
      result,
    },
    db,
  )
}

async function locateInvoice(
  provider: PaymentProviderId,
  event: NormalizedWebhook,
): Promise<InvoiceRow | null> {
  if (event.customData.invoiceId) {
    const invoice = await findInvoiceById(event.customData.invoiceId)
    if (invoice) return invoice
  }
  if (event.providerRef) {
    const invoice = await findInvoiceByProviderRef(provider, event.providerRef)
    if (invoice) return invoice
  }
  if (event.providerSubscriptionRef) {
    const subscription = await findSubscriptionByProviderRef(
      provider,
      event.providerSubscriptionRef,
    )
    if (subscription) {
      return findLatestPendingInvoice(subscription.organizationId, provider)
    }
  }
  if (event.customData.organizationId) {
    return findLatestPendingInvoice(event.customData.organizationId, provider)
  }
  return null
}

async function locateSubscription(
  provider: PaymentProviderId,
  event: NormalizedWebhook,
): Promise<SubscriptionRow | null> {
  if (event.providerSubscriptionRef) {
    const subscription = await findSubscriptionByProviderRef(
      provider,
      event.providerSubscriptionRef,
    )
    if (subscription) return subscription
  }
  if (event.customData.invoiceId) {
    const invoice = await findInvoiceById(event.customData.invoiceId)
    if (invoice?.subscriptionId) {
      return findSubscriptionById(invoice.subscriptionId)
    }
  }
  if (event.customData.organizationId) {
    return findLatestSubscription(event.customData.organizationId)
  }
  return null
}

type PaidInput = {
  provider: PaymentProviderId
  invoice: InvoiceRow
  event: NormalizedWebhook | null
}

async function finalizePaidInvoice(input: PaidInput): Promise<string> {
  const result = await prisma.$transaction(
    async (tx) => {
      const invoice = await tx.subscriptionInvoice.findUnique({
        where: { id: input.invoice.id },
        select: {
          id: true,
          organizationId: true,
          planKey: true,
          interval: true,
          amountMinor: true,
          currency: true,
          provider: true,
          providerRef: true,
          status: true,
        },
      })
      if (!invoice) return "invoice_not_found"
      if (invoice.status === "paid") {
        await record(input.provider, input.event, "duplicate_paid", {
          organizationId: invoice.organizationId,
          invoiceId: invoice.id,
        })
        return "duplicate_paid"
      }

      const now = new Date()
      const existing = await tx.subscription.findFirst({
        where: { organizationId: invoice.organizationId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          currentPeriodEnd: true,
          providerSubscriptionRef: true,
        },
      })

      // Renewals extend from the paid-through date; a first payment or a
      // lapsed subscription starts today.
      const paidThrough =
        existing &&
        existing.status !== "trial" &&
        existing.currentPeriodEnd &&
        existing.currentPeriodEnd.getTime() > now.getTime()
          ? existing.currentPeriodEnd
          : null
      const periodStart = paidThrough ? laterOf(now, paidThrough) : now
      const periodEnd = addInterval(periodStart, invoice.interval)
      const graceEndsAt = addDays(
        periodEnd,
        graceDaysFor(invoice.planKey),
      )
      const providerSubscriptionRef =
        input.event?.providerSubscriptionRef ??
        existing?.providerSubscriptionRef ??
        null

      await tx.subscriptionInvoice.update({
        where: { id: invoice.id },
        data: {
          status: "paid",
          paidAt: now,
          periodStart,
          periodEnd,
          providerRef: invoice.providerRef ?? input.event?.providerRef ?? null,
          subscriptionId: existing?.id ?? undefined,
        },
      })

      let subscriptionId: string
      if (existing) {
        subscriptionId = existing.id
        await tx.subscription.update({
          where: { id: existing.id },
          data: {
            planKey: invoice.planKey,
            interval: invoice.interval,
            status: "active",
            provider: invoice.provider ?? input.provider,
            providerSubscriptionRef,
            currency: invoice.currency,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            graceEndsAt,
            cancelledAt: null,
          },
        })
      } else {
        const created = await tx.subscription.create({
          data: {
            organizationId: invoice.organizationId,
            planKey: invoice.planKey,
            interval: invoice.interval,
            status: "active",
            provider: invoice.provider ?? input.provider,
            providerSubscriptionRef,
            currency: invoice.currency,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            graceEndsAt,
          },
          select: { id: true },
        })
        subscriptionId = created.id
      }

      await tx.subscriptionInvoice.update({
        where: { id: invoice.id },
        data: { subscriptionId },
      })

      await record(input.provider, input.event, "paid", {
        organizationId: invoice.organizationId,
        subscriptionId,
        invoiceId: invoice.id,
      }, tx)

      return "paid"
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  )

  return result
}

async function markInvoiceFailed(input: {
  provider: PaymentProviderId
  invoice: InvoiceRow
  event: NormalizedWebhook | null
}): Promise<string> {
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.subscriptionInvoice.findUnique({
      where: { id: input.invoice.id },
      select: { status: true },
    })
    if (!current) return "invoice_not_found"

    // Paid/refunded is terminal: an out-of-order failure/cancel event must not
    // regress an invoice that already settled or move a paid subscription.
    if (current.status === "paid" || current.status === "refunded") {
      await record(input.provider, input.event, "ignored_terminal", {
        organizationId: input.invoice.organizationId,
        invoiceId: input.invoice.id,
      }, tx)
      return "ignored_terminal"
    }

    await tx.subscriptionInvoice.updateMany({
      where: { id: input.invoice.id, status: "pending" },
      data: { status: "failed" },
    })

    const subscription = await tx.subscription.findFirst({
      where: { organizationId: input.invoice.organizationId },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true, planKey: true },
    })
    if (
      subscription &&
      (subscription.status === "active" || subscription.status === "trial")
    ) {
      await tx.subscription.update({
        where: { id: subscription.id },
        data: {
          status: "past_due",
          graceEndsAt: addDays(new Date(), graceDaysFor(subscription.planKey)),
        },
      })
    }

    await record(input.provider, input.event, "failed", {
      organizationId: input.invoice.organizationId,
      subscriptionId: subscription?.id ?? null,
      invoiceId: input.invoice.id,
    }, tx)
    return "failed"
  })
  return result
}

function paddleStatus(value: string | null | undefined): SubscriptionStatus | null {
  if (!value) return null
  switch (value.toLowerCase()) {
    case "active":
      return "active"
    case "trialing":
    case "trial":
      return "trial"
    case "past_due":
    case "paused":
      return "past_due"
    case "canceled":
    case "cancelled":
      return "cancelled"
    default:
      return null
  }
}

async function updateSubscriptionFromEvent(
  provider: PaymentProviderId,
  event: NormalizedWebhook,
): Promise<string> {
  const subscription = await locateSubscription(provider, event)
  if (!subscription) {
    await record(provider, event, "subscription_not_found")
    return "subscription_not_found"
  }
  if (!orgMatches(event, subscription.organizationId)) {
    logRejected(provider, event, "organization_mismatch")
    await record(provider, event, "rejected_mismatch", {
      organizationId: subscription.organizationId,
      subscriptionId: subscription.id,
    })
    return "rejected_mismatch"
  }

  const mapped = paddleStatus(event.subscriptionStatus)
  const now = new Date()
  const planKey =
    event.customData.planKey && getPlan(event.customData.planKey)
      ? normalizePlanKey(event.customData.planKey)
      : subscription.planKey
  const periodEnd = event.periodEnd ?? subscription.currentPeriodEnd
  const interval =
    event.customData.interval === "monthly" ||
    event.customData.interval === "yearly"
      ? event.customData.interval
      : subscription.interval

  const data: Prisma.SubscriptionUpdateInput = {
    provider,
    providerSubscriptionRef:
      event.providerSubscriptionRef ?? subscription.providerSubscriptionRef,
    planKey,
    interval,
  }
  let nextStatus: SubscriptionStatus = subscription.status

  if (event.periodStart) data.currentPeriodStart = event.periodStart
  if (event.periodEnd) data.currentPeriodEnd = event.periodEnd

  if (mapped === "active") {
    nextStatus = "active"
    data.status = "active"
    data.cancelledAt = null
    data.graceEndsAt = periodEnd
      ? addDays(periodEnd, graceDaysFor(planKey))
      : null
  } else if (mapped === "trial") {
    nextStatus = "trial"
    data.status = "trial"
    data.trialEndsAt = periodEnd ?? subscription.trialEndsAt
  } else if (mapped === "past_due") {
    nextStatus = "past_due"
    data.status = "past_due"
    data.graceEndsAt = addDays(now, graceDaysFor(planKey))
  } else if (mapped === "cancelled") {
    nextStatus = "cancelled"
    data.status = "cancelled"
    data.cancelledAt = subscription.cancelledAt ?? now
  } else if (event.eventType.startsWith("subscription.cancel")) {
    nextStatus = "cancelled"
    data.status = "cancelled"
    data.cancelledAt = subscription.cancelledAt ?? now
  }

  await prisma.subscription.update({
    where: { id: subscription.id },
    data,
  })

  const result = "subscription_" + nextStatus
  await record(provider, event, result, {
    organizationId: subscription.organizationId,
    subscriptionId: subscription.id,
  })
  return result
}

async function completeTransaction(event: NormalizedWebhook): Promise<string> {
  const invoice = await locateInvoice("paddle", event)
  if (!invoice) {
    // Paddle auto-renewals may arrive without a checkout invoice. Record the
    // paid period against the subscription and keep the invoice history.
    const subscription = await locateSubscription("paddle", event)
    if (!subscription) {
      await record("paddle", event, "invoice_not_found")
      return "invoice_not_found"
    }
    if (!orgMatches(event, subscription.organizationId)) {
      logRejected("paddle", event, "organization_mismatch")
      await record("paddle", event, "rejected_mismatch", {
        organizationId: subscription.organizationId,
        subscriptionId: subscription.id,
      })
      return "rejected_mismatch"
    }
    if (
      event.customData.planKey &&
      normalizePlanKey(event.customData.planKey) !== subscription.planKey
    ) {
      logRejected("paddle", event, "plan_mismatch")
      await record("paddle", event, "rejected_mismatch", {
        organizationId: subscription.organizationId,
        subscriptionId: subscription.id,
      })
      return "rejected_mismatch"
    }
    if (
      !event.amountMinor ||
      event.amountMinor <= 0 ||
      !event.currency ||
      event.currency !== subscription.currency
    ) {
      logRejected("paddle", event, "amount_or_currency_mismatch")
      await record("paddle", event, "rejected_mismatch", {
        organizationId: subscription.organizationId,
        subscriptionId: subscription.id,
      })
      return "rejected_mismatch"
    }

    const renewal = await createInvoice({
      organizationId: subscription.organizationId,
      subscriptionId: subscription.id,
      planKey: subscription.planKey,
      interval: subscription.interval,
      amountMinor: event.amountMinor,
      currency: event.currency,
      provider: "paddle",
      providerRef: event.providerRef,
      status: "pending",
    })
    return finalizePaidInvoice({ provider: "paddle", invoice: renewal, event })
  }
  if (!orgMatches(event, invoice.organizationId)) {
    logRejected("paddle", event, "organization_mismatch")
    await record("paddle", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "rejected_mismatch"
  }
  if (!planMatches(event, invoice)) {
    logRejected("paddle", event, "plan_mismatch")
    await record("paddle", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "rejected_mismatch"
  }
  if (invoice.status === "paid") {
    await record("paddle", event, "duplicate_paid", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "duplicate_paid"
  }
  if (!amountMatches(event, invoice)) {
    logRejected("paddle", event, "amount_or_currency_mismatch")
    await record("paddle", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "rejected_mismatch"
  }

  return finalizePaidInvoice({ provider: "paddle", invoice, event })
}

async function failTransaction(event: NormalizedWebhook): Promise<string> {
  const invoice = await locateInvoice("paddle", event)
  if (!invoice) {
    const subscription = await locateSubscription("paddle", event)
    if (!subscription) {
      await record("paddle", event, "invoice_not_found")
      return "invoice_not_found"
    }
    if (!orgMatches(event, subscription.organizationId)) {
      logRejected("paddle", event, "organization_mismatch")
      await record("paddle", event, "rejected_mismatch", {
        organizationId: subscription.organizationId,
        subscriptionId: subscription.id,
      })
      return "rejected_mismatch"
    }
    await prisma.subscription.updateMany({
      where: { id: subscription.id },
      data: {
        status: "past_due",
        graceEndsAt: addDays(new Date(), graceDaysFor(subscription.planKey)),
      },
    })

    let failedInvoiceId: string | null = null
    if (
      event.amountMinor &&
      event.amountMinor > 0 &&
      event.currency === subscription.currency
    ) {
      const failedInvoice = await createInvoice({
        organizationId: subscription.organizationId,
        subscriptionId: subscription.id,
        planKey: subscription.planKey,
        interval: subscription.interval,
        amountMinor: event.amountMinor,
        currency: subscription.currency,
        provider: "paddle",
        providerRef: event.providerRef,
        status: "failed",
      })
      failedInvoiceId = failedInvoice.id
    }

    await record("paddle", event, "failed", {
      organizationId: subscription.organizationId,
      subscriptionId: subscription.id,
      invoiceId: failedInvoiceId,
    })
    return "failed"
  }

  if (!orgMatches(event, invoice.organizationId)) {
    logRejected("paddle", event, "organization_mismatch")
    await record("paddle", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "rejected_mismatch"
  }

  return markInvoiceFailed({ provider: "paddle", invoice, event })
}

async function cancelTransaction(event: NormalizedWebhook): Promise<string> {
  const invoice = await locateInvoice("paddle", event)
  if (!invoice) {
    await record("paddle", event, "invoice_not_found")
    return "invoice_not_found"
  }
  const result = await markInvoiceFailed({
    provider: "paddle",
    invoice,
    event,
  })
  return result === "failed" ? "cancelled" : result
}

export async function handlePaddleWebhook(
  headers: Record<string, string | string[] | undefined>,
  rawBody: Buffer,
): Promise<WebhookAck> {
  const config = billingConfig()
  const provider = providerById("paddle")
  const event = await provider.verifyWebhook(headers, rawBody, config)

  const existing = await findEvent("paddle", event.eventId)
  if (existing) return { result: existing.result, duplicate: true }

  switch (event.eventType) {
    case "transaction.completed":
      return { result: await completeTransaction(event), duplicate: false }
    case "transaction.payment_failed":
      return { result: await failTransaction(event), duplicate: false }
    case "transaction.canceled":
    case "transaction.cancelled":
      return { result: await cancelTransaction(event), duplicate: false }
    case "subscription.created":
    case "subscription.activated":
    case "subscription.updated":
    case "subscription.canceled":
    case "subscription.cancelled":
      return {
        result: await updateSubscriptionFromEvent("paddle", event),
        duplicate: false,
      }
    default:
      await record("paddle", event, "ignored")
      return { result: "ignored", duplicate: false }
  }
}

function providerInvoice(invoice: InvoiceRow): ProviderInvoice {
  return {
    id: invoice.id,
    organizationId: invoice.organizationId,
    providerRef: invoice.providerRef,
    amountMinor: invoice.amountMinor,
    currency: invoice.currency as PaymentCurrency,
    metadata: {
      organization_id: invoice.organizationId,
      invoice_id: invoice.id,
      plan_key: invoice.planKey,
      interval: invoice.interval,
    },
  }
}

function statusMatches(
  status: ProviderStatus,
  invoice: InvoiceRow,
): boolean {
  if (status.amountMinor === undefined || status.amountMinor <= 0) return false
  if (!status.currency) return false
  return (
    status.amountMinor === invoice.amountMinor &&
    status.currency === (invoice.currency as PaymentCurrency)
  )
}

async function verifyUddoktaInvoice(
  invoice: InvoiceRow,
  event: NormalizedWebhook | null,
): Promise<string> {
  if (invoice.status === "paid") {
    await record("uddoktapay", event, "duplicate_paid", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "duplicate_paid"
  }

  const provider = providerById("uddoktapay")
  let status: ProviderStatus | null = null
  if (invoice.providerRef && provider.fetchStatus) {
    try {
      status = await provider.fetchStatus(providerInvoice(invoice), billingConfig())
    } catch {
      status = null
    }
  }

  if (!status || status.outcome === "ignored") {
    await record("uddoktapay", event, "pending_review", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "pending_review"
  }

  const metadataOrg = firstString(
    status.metadata?.organization_id,
    status.metadata?.organizationId,
  )
  if (metadataOrg && metadataOrg !== invoice.organizationId) {
    logRejected(
      "uddoktapay",
      {
        eventId: invoice.providerRef ?? invoice.id,
        eventType: "verify",
      },
      "organization_mismatch",
    )
    await record("uddoktapay", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return "rejected_mismatch"
  }

  if (status.outcome === "paid") {
    if (!statusMatches(status, invoice)) {
      logRejected(
        "uddoktapay",
        {
          eventId: invoice.providerRef ?? invoice.id,
          eventType: "verify",
        },
        "amount_or_currency_mismatch",
      )
      await record("uddoktapay", event, "rejected_mismatch", {
        organizationId: invoice.organizationId,
        invoiceId: invoice.id,
      })
      return "rejected_mismatch"
    }
    return finalizePaidInvoice({ provider: "uddoktapay", invoice, event })
  }

  if (status.outcome === "failed" || status.outcome === "cancelled") {
    await markInvoiceFailed({ provider: "uddoktapay", invoice, event })
    return status.outcome
  }

  await record("uddoktapay", event, "pending_review", {
    organizationId: invoice.organizationId,
    invoiceId: invoice.id,
  })
  return "pending_review"
}

export async function handleUddoktaWebhook(
  headers: Record<string, string | string[] | undefined>,
  rawBody: Buffer,
): Promise<WebhookAck> {
  const config = billingConfig()
  const provider = providerById("uddoktapay")
  const event = await provider.verifyWebhook(headers, rawBody, config)

  const existing = await findEvent("uddoktapay", event.eventId)
  if (existing) return { result: existing.result, duplicate: true }

  let invoice = await locateInvoice("uddoktapay", event)
  if (!invoice) {
    await record("uddoktapay", event, "invoice_not_found")
    return { result: "invoice_not_found", duplicate: false }
  }
  if (!orgMatches(event, invoice.organizationId)) {
    logRejected("uddoktapay", event, "organization_mismatch")
    await record("uddoktapay", event, "rejected_mismatch", {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
    })
    return { result: "rejected_mismatch", duplicate: false }
  }

  if (event.providerRef && !invoice.providerRef) {
    await prisma.subscriptionInvoice.updateMany({
      where: { id: invoice.id, providerRef: null },
      data: { providerRef: event.providerRef },
    })
    invoice = { ...invoice, providerRef: event.providerRef }
  }

  return {
    result: await verifyUddoktaInvoice(invoice, event),
    duplicate: false,
  }
}

export async function handleUddoktaReturn(input: {
  invoiceId?: string
  providerRef?: string
}): Promise<UddoktaReturnResult> {
  let invoice: InvoiceRow | null = null
  if (input.invoiceId) {
    invoice = await findInvoiceById(input.invoiceId)
  }
  if (!invoice && input.providerRef) {
    invoice = await findInvoiceByProviderRef("uddoktapay", input.providerRef)
  }
  if (!invoice) throw new AppError("NOT_FOUND", "Billing invoice not found.")

  if (input.providerRef && !invoice.providerRef) {
    await prisma.subscriptionInvoice.updateMany({
      where: { id: invoice.id, providerRef: null },
      data: { providerRef: input.providerRef },
    })
    invoice = { ...invoice, providerRef: input.providerRef }
  }

  const result = await verifyUddoktaInvoice(invoice, null)
  const status: UddoktaReturnResult["status"] =
    result === "paid"
      ? "paid"
      : result === "failed" || result === "cancelled"
        ? "failed"
        : "pending"

  return {
    status,
    invoiceId: invoice.id,
    returnUrl: billingConfig().returnUrl,
  }
}

export { WebhookVerificationError }
