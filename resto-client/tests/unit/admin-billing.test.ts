import assert from "node:assert/strict"
import { test } from "node:test"

import {
  BILLING_POLL_MAX_MS,
  billingIntervalLabel,
  billingProviderHint,
  billingProviderLabel,
  billingReturnBanner,
  billingReturnResolved,
  billingStatusLabel,
  formatBillingAmount,
  formatBillingDate,
  latestInvoice,
  planNameFor,
  subscriptionNotice,
} from "../../components/admin/billing-format"
import type {
  BillingInvoice,
  BillingOverview,
} from "../../components/admin/queries/billing"

// Mocked API data modelled on the billing contracts. No network calls.
const invoice = (overrides: Partial<BillingInvoice> = {}): BillingInvoice => ({
  id: "inv_1",
  planKey: "growth",
  interval: "monthly",
  amountMinor: 400_000,
  currency: "BDT",
  provider: "uddoktapay",
  providerRef: null,
  status: "pending",
  periodStart: null,
  periodEnd: null,
  paidAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
})

const overview = (
  overrides: Partial<BillingOverview> = {}
): BillingOverview => ({
  subscription: {
    id: "sub_1",
    planKey: "growth",
    interval: "monthly",
    status: "active",
    provider: "uddoktapay",
    providerSubscriptionRef: null,
    currency: "BDT",
    currentPeriodStart: "2026-01-01T00:00:00.000Z",
    currentPeriodEnd: "2026-02-01T00:00:00.000Z",
    trialEndsAt: null,
    graceEndsAt: null,
    cancelledAt: null,
  },
  access: {
    status: "active",
    access: "full",
    planKey: "growth",
    trialEndsAt: null,
    periodEnd: "2026-02-01T00:00:00.000Z",
    graceEndsAt: null,
    cancelledAt: null,
    warning: false,
  },
  invoices: [],
  ...overrides,
})

test("billing statuses map to human labels and unknown values fall back", () => {
  assert.equal(billingStatusLabel("trial"), "Trial")
  assert.equal(billingStatusLabel("active"), "Active")
  assert.equal(billingStatusLabel("past_due"), "Past due")
  assert.equal(billingStatusLabel("cancelled"), "Cancelled")
  assert.equal(billingStatusLabel("expired"), "Expired")
  assert.equal(billingStatusLabel("pending"), "Pending")
  assert.equal(billingStatusLabel("paid"), "Paid")
  assert.equal(billingStatusLabel("failed"), "Failed")
  assert.equal(billingStatusLabel("needs_attention"), "Needs Attention")
  assert.equal(billingStatusLabel(null), "—")
})

test("interval and provider labels are explicit", () => {
  assert.equal(billingIntervalLabel("monthly"), "Monthly")
  assert.equal(billingIntervalLabel("yearly"), "Yearly")
  assert.equal(billingIntervalLabel(null), "—")

  assert.equal(billingProviderLabel("uddoktapay"), "UddoktaPay")
  assert.equal(billingProviderLabel("paddle"), "Paddle")
  assert.equal(billingProviderLabel("manual"), "Manual")
  assert.equal(billingProviderLabel(null), "—")
})

test("provider hints follow the currency routing", () => {
  assert.match(billingProviderHint("BDT"), /UddoktaPay/)
  assert.match(billingProviderHint("USD"), /Paddle/)
})

test("prices format and missing prices say not offered", () => {
  assert.equal(formatBillingAmount(null, "BDT"), "Not offered")
  assert.equal(formatBillingAmount(undefined, "USD"), "Not offered")
  assert.match(formatBillingAmount(2_900, "USD"), /29/)
})

test("dates render as ISO days and invalid values are guarded", () => {
  assert.equal(formatBillingDate("2026-02-01T12:34:56.000Z"), "2026-02-01")
  assert.equal(formatBillingDate(null), "—")
  assert.equal(formatBillingDate("not-a-date"), "—")
})

test("plan names resolve from the catalogue with a key fallback", () => {
  const plans = [
    {
      key: "growth",
      name: "Growth",
      description: "",
      features: [],
      trialDays: 14,
      graceDays: 7,
      prices: {
        monthly: {
          BDT: { amountMinor: 400_000 },
          USD: { amountMinor: 7_900 },
        },
        yearly: {
          BDT: { amountMinor: 4_000_000 },
          USD: { amountMinor: 79_000 },
        },
      },
    },
  ]
  assert.equal(planNameFor(plans, "growth"), "Growth")
  assert.equal(planNameFor(plans, "pro"), "pro")
  assert.equal(planNameFor(undefined, "growth"), "growth")
  assert.equal(planNameFor(plans, null), "—")
})

test("latestInvoice picks the newest invoice regardless of API order", () => {
  const older = invoice({
    id: "older",
    status: "paid",
    createdAt: "2025-12-01T00:00:00.000Z",
  })
  const newer = invoice({
    id: "newer",
    status: "pending",
    createdAt: "2026-01-01T00:00:00.000Z",
  })
  assert.equal(latestInvoice([older, newer])?.id, "newer")
  assert.equal(latestInvoice([]), null)
  assert.equal(latestInvoice(undefined), null)
})

test("subscription notices cover grace, read-only, blocked and cancellation", () => {
  assert.equal(subscriptionNotice(overview()), null)

  const grace = subscriptionNotice(
    overview({
      access: {
        ...overview().access,
        access: "grace",
        warning: true,
        graceEndsAt: "2026-02-08T00:00:00.000Z",
      },
    })
  )
  assert.equal(grace?.tone, "warning")
  assert.match(grace?.title ?? "", /grace/i)

  const readOnly = subscriptionNotice(
    overview({
      access: { ...overview().access, access: "read_only", warning: true },
    })
  )
  assert.equal(readOnly?.tone, "error")
  assert.match(readOnly?.title ?? "", /read-only/i)

  const blocked = subscriptionNotice(
    overview({
      access: { ...overview().access, access: "blocked", warning: true },
    })
  )
  assert.equal(blocked?.tone, "error")

  const cancelled = subscriptionNotice(
    overview({
      subscription: {
        ...overview().subscription!,
        status: "cancelled",
        cancelledAt: "2026-01-15T00:00:00.000Z",
      },
    })
  )
  assert.equal(cancelled?.tone, "info")
  assert.match(cancelled?.title ?? "", /cancelled/i)
})

test("a paid query parameter alone is never shown as paid", () => {
  const banner = billingReturnBanner({
    queryParam: "paid",
    overview: overview({ invoices: [invoice({ status: "pending" })] }),
  })
  assert.equal(banner.tone, "info")
  assert.equal(banner.polling, true)
  assert.match(banner.title, /Confirming/)
})

test("a paid invoice confirms the return", () => {
  const banner = billingReturnBanner({
    queryParam: "paid",
    overview: overview({
      invoices: [
        invoice({ status: "paid", paidAt: "2026-01-01T00:01:00.000Z" }),
      ],
    }),
  })
  assert.equal(banner.tone, "success")
  assert.equal(banner.polling, false)
})

test("failed invoices and failed parameters surface an error", () => {
  const failedInvoice = billingReturnBanner({
    queryParam: "pending",
    overview: overview({ invoices: [invoice({ status: "failed" })] }),
  })
  assert.equal(failedInvoice.tone, "error")

  const failedParam = billingReturnBanner({
    queryParam: "failed",
    overview: overview(),
  })
  assert.equal(failedParam.tone, "error")
})

test("cancelled checkouts are informational and polling expiry stops", () => {
  const cancelled = billingReturnBanner({
    queryParam: "cancelled",
    overview: overview({ invoices: [invoice()] }),
  })
  assert.equal(cancelled.tone, "info")
  assert.match(cancelled.title, /cancelled/i)
  assert.equal(cancelled.polling, false)

  const expired = billingReturnBanner({
    queryParam: "pending",
    overview: overview({ invoices: [invoice()] }),
    pollingExpired: true,
  })
  assert.equal(expired.tone, "info")
  assert.match(expired.title, /Still confirming/)
  assert.equal(expired.polling, false)
})

test("return polling stops only on paid or failed invoices", () => {
  assert.equal(billingReturnResolved(undefined), false)
  assert.equal(billingReturnResolved(overview()), false)
  assert.equal(
    billingReturnResolved(
      overview({ invoices: [invoice({ status: "pending" })] })
    ),
    false
  )
  assert.equal(
    billingReturnResolved(
      overview({ invoices: [invoice({ status: "paid" })] })
    ),
    true
  )
  assert.equal(
    billingReturnResolved(
      overview({ invoices: [invoice({ status: "failed" })] })
    ),
    true
  )
  assert.ok(BILLING_POLL_MAX_MS > 0)
})

test("no billing query parameter renders no return banner", () => {
  const banner = billingReturnBanner({ overview: overview() })
  assert.equal(banner.tone, "none")
})
