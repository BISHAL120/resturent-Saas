/**
 * Pure billing presentation helpers shared by the owner billing screen and the
 * admin-wide subscription notice. Kept free of React so the status mapping,
 * formatting and return-polling rules are unit testable.
 */
import { formatMoney } from "@/lib/format"

import type {
  BillingCurrency,
  BillingInvoice,
  BillingOverview,
  BillingPlan,
} from "./queries/billing"

export const BILLING_POLL_INTERVAL_MS = 3_000
export const BILLING_POLL_MAX_MS = 60_000

const STATUS_LABELS: Record<string, string> = {
  trial: "Trial",
  active: "Active",
  past_due: "Past due",
  cancelled: "Cancelled",
  expired: "Expired",
  none: "No subscription",
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
}

export function billingStatusLabel(status: string | null | undefined): string {
  if (!status) return "—"
  const known = STATUS_LABELS[status]
  if (known) return known
  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function billingIntervalLabel(
  interval: string | null | undefined
): string {
  if (interval === "yearly") return "Yearly"
  if (interval === "monthly") return "Monthly"
  return "—"
}

export function billingProviderLabel(
  provider: string | null | undefined
): string {
  if (provider === "uddoktapay") return "UddoktaPay"
  if (provider === "paddle") return "Paddle"
  if (provider === "manual") return "Manual"
  return "—"
}

export function billingProviderHint(currency: BillingCurrency): string {
  return currency === "BDT"
    ? "Bangladesh · BDT checkout through UddoktaPay."
    : "Global · USD checkout through Paddle."
}

export function formatBillingAmount(
  amountMinor: number | null | undefined,
  currency: string
): string {
  if (amountMinor === null || amountMinor === undefined) return "Not offered"
  return formatMoney(amountMinor, currency)
}

export function formatBillingDate(value: string | null | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toISOString().slice(0, 10)
}

export function planNameFor(
  plans: BillingPlan[] | undefined,
  planKey: string | null | undefined
): string {
  if (!planKey) return "—"
  return plans?.find((plan) => plan.key === planKey)?.name ?? planKey
}

export function latestInvoice(
  invoices: BillingInvoice[] | undefined
): BillingInvoice | null {
  if (!invoices || invoices.length === 0) return null
  return (
    [...invoices].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    )[0] ?? null
  )
}

/** A return is resolved once the latest invoice reaches a terminal state. */
export function billingReturnResolved(
  overview: BillingOverview | null | undefined
): boolean {
  const latest = latestInvoice(overview?.invoices)
  return latest?.status === "paid" || latest?.status === "failed"
}

export type BillingNoticeTone = "info" | "warning" | "error"

export type BillingNotice = {
  tone: BillingNoticeTone
  title: string
  description: string
  date: string | null
}

/** Admin-wide subscription banner content; null means no banner. */
export function subscriptionNotice(
  overview: BillingOverview | null | undefined
): BillingNotice | null {
  if (!overview) return null
  const { access, subscription } = overview

  if (access.access === "grace") {
    return {
      tone: "warning",
      title: "Payment overdue — grace period",
      description:
        "Full access continues during grace. Renew before it ends to avoid read-only access.",
      date: access.graceEndsAt,
    }
  }

  if (access.access === "read_only") {
    return {
      tone: "error",
      title: "Subscription expired — read-only",
      description:
        "Reads still work, but changes are blocked. Renew your plan to restore full access.",
      date: access.graceEndsAt,
    }
  }

  if (access.access === "blocked") {
    return {
      tone: "error",
      title: "Subscription blocked",
      description:
        "Staff changes are blocked. Renew your plan from Billing to restore access.",
      date: access.graceEndsAt,
    }
  }

  if (subscription?.status === "cancelled" || access.cancelledAt) {
    return {
      tone: "info",
      title: "Subscription cancelled",
      description:
        "Your plan stays active until the end of the paid period. Renew to keep access after that.",
      date: access.periodEnd,
    }
  }

  return null
}

export type BillingReturnTone = "success" | "info" | "error" | "none"

export type BillingReturnBanner = {
  tone: BillingReturnTone
  title: string
  description: string
  polling: boolean
}

const NO_RETURN_BANNER: BillingReturnBanner = {
  tone: "none",
  title: "",
  description: "",
  polling: false,
}

/**
 * Resolve the banner after a provider redirect. The `billing` query parameter
 * is only a hint: success is shown only when the latest invoice is paid in the
 * API response, never from the URL alone.
 */
export function billingReturnBanner(input: {
  queryParam?: string | null
  overview?: BillingOverview | null
  pollingExpired?: boolean
}): BillingReturnBanner {
  const param = input.queryParam?.trim().toLowerCase() ?? null
  if (!param) return NO_RETURN_BANNER

  const latest = latestInvoice(input.overview?.invoices)

  if (latest?.status === "paid") {
    return {
      tone: "success",
      title: "Payment confirmed",
      description:
        "The invoice is marked paid and your subscription period is updated.",
      polling: false,
    }
  }

  if (latest?.status === "failed" || param === "failed") {
    return {
      tone: "error",
      title: "Payment did not complete",
      description:
        "No subscription change was recorded. You can start a new checkout.",
      polling: false,
    }
  }

  if (param === "cancelled") {
    return {
      tone: "info",
      title: "Checkout cancelled",
      description:
        "No payment was taken. You can choose a plan whenever you are ready.",
      polling: false,
    }
  }

  if (latest?.status === "pending" || param === "paid" || param === "pending") {
    if (input.pollingExpired) {
      return {
        tone: "info",
        title: "Still confirming payment",
        description:
          "This is taking longer than usual. Refresh this page in a minute to see the latest status.",
        polling: false,
      }
    }
    return {
      tone: "info",
      title: "Confirming payment…",
      description:
        "We are checking with the payment provider and your billing record. Keep this page open.",
      polling: true,
    }
  }

  return NO_RETURN_BANNER
}
