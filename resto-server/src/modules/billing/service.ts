/**
 * Owner billing service.
 *
 * Org identity always comes from the resolved tenant context, never from the
 * request body. A checkout only creates a pending invoice; money moves when a
 * verified webhook/verify call lands (see webhooks.ts).
 */
import { prisma } from "@/lib/prisma"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import { getSubscriptionAccess, type SubscriptionAccessInfo } from "./access"
import {
  billingPlans,
  getPlan,
  priceFor,
  type Plan,
} from "./plans"
import { billingConfig, providerForCurrency } from "./registry"
import {
  createInvoice,
  findLatestSubscription,
  listInvoices,
  updateInvoice,
  type InvoiceRow,
  type SubscriptionRow,
} from "./repository"
import {
  ProviderUnavailableError,
  type BillingIntervalName,
  type PaymentCurrency,
} from "./types"

export type PlanPriceView = {
  amountMinor: number | null
}

export type PlanView = {
  key: string
  name: string
  description: string
  features: string[]
  trialDays: number
  graceDays: number
  prices: Record<BillingIntervalName, Record<PaymentCurrency, PlanPriceView>>
}

export type SubscriptionView = {
  id: string
  planKey: string
  interval: BillingIntervalName
  status: string
  provider: string | null
  providerSubscriptionRef: string | null
  currency: PaymentCurrency
  currentPeriodStart: Date | null
  currentPeriodEnd: Date | null
  trialEndsAt: Date | null
  graceEndsAt: Date | null
  cancelledAt: Date | null
}

export type InvoiceView = {
  id: string
  planKey: string
  interval: BillingIntervalName
  amountMinor: number
  currency: PaymentCurrency
  provider: string | null
  providerRef: string | null
  status: string
  periodStart: Date | null
  periodEnd: Date | null
  paidAt: Date | null
  createdAt: Date
}

export type BillingOverview = {
  subscription: SubscriptionView | null
  access: SubscriptionAccessInfo
  invoices: InvoiceView[]
}

export type CheckoutView = {
  invoiceId: string
  planKey: string
  interval: BillingIntervalName
  provider: string
  checkoutUrl: string
  status: string
  amountMinor: number
  currency: PaymentCurrency
}

export type CheckoutRequest = {
  planKey: string
  interval: BillingIntervalName
  region?: "BD" | "GLOBAL"
  currency?: PaymentCurrency
}

function planPriceView(plan: Plan): PlanView {
  const prices = {} as PlanView["prices"]
  for (const interval of ["monthly", "yearly"] as const) {
    prices[interval] = {
      BDT: { amountMinor: plan.prices[interval].BDT.amountMinor || null },
      USD: { amountMinor: plan.prices[interval].USD.amountMinor || null },
    }
  }
  return {
    key: plan.key,
    name: plan.name,
    description: plan.description,
    features: plan.features,
    trialDays: plan.trialDays,
    graceDays: plan.graceDays,
    prices,
  }
}

export function listPlans(): PlanView[] {
  return billingPlans().map(planPriceView)
}

function subscriptionView(subscription: SubscriptionRow): SubscriptionView {
  return {
    id: subscription.id,
    planKey: subscription.planKey,
    interval: subscription.interval,
    status: subscription.status,
    provider: subscription.provider,
    providerSubscriptionRef: subscription.providerSubscriptionRef,
    currency: subscription.currency,
    currentPeriodStart: subscription.currentPeriodStart,
    currentPeriodEnd: subscription.currentPeriodEnd,
    trialEndsAt: subscription.trialEndsAt,
    graceEndsAt: subscription.graceEndsAt,
    cancelledAt: subscription.cancelledAt,
  }
}

function invoiceView(invoice: InvoiceRow): InvoiceView {
  return {
    id: invoice.id,
    planKey: invoice.planKey,
    interval: invoice.interval,
    amountMinor: invoice.amountMinor,
    currency: invoice.currency,
    provider: invoice.provider,
    providerRef: invoice.providerRef,
    status: invoice.status,
    periodStart: invoice.periodStart,
    periodEnd: invoice.periodEnd,
    paidAt: invoice.paidAt,
    createdAt: invoice.createdAt,
  }
}

export async function getBillingOverview(
  ctx: ApiContext,
): Promise<BillingOverview> {
  const [subscription, access, invoices] = await Promise.all([
    findLatestSubscription(ctx.tenant.id),
    getSubscriptionAccess(ctx.tenant.id),
    listInvoices(ctx.tenant.id),
  ])
  return {
    subscription: subscription ? subscriptionView(subscription) : null,
    access,
    invoices: invoices.map(invoiceView),
  }
}

function resolveCurrency(
  input: CheckoutRequest,
  fallback: PaymentCurrency,
): PaymentCurrency {
  if (input.currency) return input.currency
  if (input.region === "BD") return "BDT"
  if (input.region === "GLOBAL") return "USD"
  return fallback
}

export async function startCheckout(
  ctx: ApiContext,
  input: CheckoutRequest,
): Promise<CheckoutView> {
  const plan = getPlan(input.planKey)
  if (!plan) {
    throw new AppError("VALIDATION_ERROR", "Unknown billing plan.", {
      fields: { planKey: "Unknown billing plan." },
    })
  }

  const organization = await prisma.organization.findUnique({
    where: { id: ctx.tenant.id },
    select: { defaultCurrency: true },
  })
  if (!organization) {
    throw new AppError("TENANT_NOT_FOUND", "Workspace not found.")
  }

  const currency = resolveCurrency(input, organization.defaultCurrency)
  const price = priceFor(plan, input.interval, currency)
  if (!price) {
    throw new AppError(
      "VALIDATION_ERROR",
      "This plan is not offered for the selected interval and currency.",
      { fields: { interval: "Pick another interval or currency." } },
    )
  }

  const config = billingConfig()
  const provider = providerForCurrency(currency, config)
  if (!provider) {
    throw new AppError(
      "BILLING_PROVIDER_UNAVAILABLE",
      currency === "BDT"
        ? "UddoktaPay is not configured for BDT subscriptions."
        : "Paddle is not configured for USD subscriptions.",
    )
  }

  const publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, "")
  if (!publicBaseUrl) {
    throw new AppError(
      "BILLING_PROVIDER_UNAVAILABLE",
      "PAYMENTS_PUBLIC_BASE_URL is required to start a hosted checkout.",
    )
  }

  const invoice = await createInvoice({
    organizationId: ctx.tenant.id,
    planKey: plan.key,
    interval: input.interval,
    amountMinor: price.amountMinor,
    currency,
    provider: provider.id,
    status: "pending",
  })

  const returnUrl =
    publicBaseUrl +
    "/api/v1/payments/return/uddoktapay?billing_invoice_id=" +
    encodeURIComponent(invoice.id)
  const cancelBase = config.returnUrl.replace(/\/+$/, "")
  const cancelUrl = cancelBase
    ? cancelBase + "?billing=cancelled"
    : publicBaseUrl + "/api/v1/admin/billing/subscription"
  const webhookUrl =
    publicBaseUrl + "/api/v1/payments/webhooks/" + provider.id

  let checkout
  try {
    checkout = await provider.createCheckout(
      {
        organizationId: ctx.tenant.id,
        invoiceId: invoice.id,
        planKey: plan.key,
        interval: input.interval,
        description: plan.name + " — " + input.interval,
        providerPriceId: price.paddlePriceId,
        amountMinor: price.amountMinor,
        currency,
        customerName: ctx.user?.name ?? null,
        customerEmail: ctx.user?.email ?? null,
        customerPhone: null,
        returnUrl,
        cancelUrl,
        webhookUrl,
      },
      config,
    )
  } catch (error) {
    await updateInvoice(invoice.id, { status: "failed" })
    if (error instanceof ProviderUnavailableError) {
      throw new AppError("BILLING_PROVIDER_UNAVAILABLE", error.message)
    }
    throw new AppError("INTERNAL", "Could not start the billing checkout.")
  }

  const updated = await updateInvoice(invoice.id, {
    providerRef: checkout.providerRef ?? null,
    checkoutUrl: checkout.checkoutUrl,
  })
  if (updated.count === 0) {
    throw new AppError("INTERNAL", "Could not save the billing checkout.")
  }

  return {
    invoiceId: invoice.id,
    planKey: plan.key,
    interval: input.interval,
    provider: provider.id,
    checkoutUrl: checkout.checkoutUrl,
    status: "pending",
    amountMinor: price.amountMinor,
    currency,
  }
}

/**
 * Cancel at period end. Access stays full until currentPeriodEnd; after that
 * the access helper returns read_only during grace and then blocks writes.
 */
export async function cancelSubscription(
  ctx: ApiContext,
): Promise<BillingOverview> {
  const subscription = await findLatestSubscription(ctx.tenant.id)
  if (!subscription) {
    throw new AppError("NOT_FOUND", "This workspace has no subscription.")
  }

  if (subscription.status === "expired") {
    return getBillingOverview(ctx)
  }

  if (
    subscription.provider === "paddle" &&
    subscription.providerSubscriptionRef &&
    (subscription.status === "active" || subscription.status === "past_due")
  ) {
    const config = billingConfig()
    const provider = providerForCurrency(subscription.currency, config)
    try {
      await provider?.cancelSubscription?.(
        subscription.providerSubscriptionRef,
        config,
      )
    } catch {
      throw new AppError(
        "BILLING_PROVIDER_UNAVAILABLE",
        "Paddle cancellation failed. Please try again.",
      )
    }
  }

  await prisma.subscription.updateMany({
    where: { id: subscription.id },
    data: {
      status: "cancelled",
      cancelledAt: subscription.cancelledAt ?? new Date(),
    },
  })

  return getBillingOverview(ctx)
}
