import assert from "node:assert/strict"
import { createHmac } from "node:crypto"

import { afterEach, test } from "vitest"

import {
  addDays,
  addInterval,
  addMonths,
  evaluateSubscriptionAccess,
  getPlan,
  majorToMinor,
  minorToMajorString,
  parsePaddleEvent,
  parsePaddleSignature,
  billingConfig,
  priceFor,
  providerForCurrency,
  resetBillingConfigForTests,
  setBillingConfigForTests,
  uddoktapayProvider,
  verifyPaddleSignature,
} from "@/modules/billing"

const PADDLE_SECRET = "paddle-unit-secret"

afterEach(() => {
  resetBillingConfigForTests()
})

function configured(): void {
  setBillingConfigForTests({
    uddoktapay: { baseUrl: "https://uddokta.test", apiKey: "uddokta-key" },
    paddle: { apiKey: "paddle-key", webhookSecret: PADDLE_SECRET },
  })
}

function subscription(
  overrides: Partial<{
    status: "trial" | "active" | "past_due" | "cancelled" | "expired"
    trialEndsAt: Date | null
    currentPeriodEnd: Date | null
    graceEndsAt: Date | null
    cancelledAt: Date | null
  }> = {},
) {
  return {
    status: "active" as const,
    trialEndsAt: null as Date | null,
    currentPeriodEnd: null as Date | null,
    graceEndsAt: null as Date | null,
    cancelledAt: null as Date | null,
    ...overrides,
  }
}

test("currency routing sends BDT to UddoktaPay and USD to Paddle", () => {
  configured()
  assert.equal(providerForCurrency("BDT")?.id, "uddoktapay")
  assert.equal(providerForCurrency("USD")?.id, "paddle")

  setBillingConfigForTests({
    uddoktapay: { baseUrl: "", apiKey: "" },
    paddle: { apiKey: "" },
  })
  assert.equal(providerForCurrency("BDT"), null)
  assert.equal(providerForCurrency("USD"), null)
})

test("uddokta converts minor units to a major-unit string", () => {
  assert.equal(minorToMajorString(10050), "100.50")
  assert.equal(minorToMajorString(100), "1.00")
  assert.equal(majorToMinor("100.50"), 10050)
  assert.equal(majorToMinor(0.01), 1)
  assert.equal(majorToMinor("not-an-amount"), undefined)
})

test("paddle signature accepts a valid HMAC and rejects tampering/expiry", () => {
  const body = Buffer.from('{"event_id":"evt_1"}')
  const now = 1_760_000_000
  const sign = (ts: number, secret = PADDLE_SECRET, payload = body) =>
    `ts=${ts};h1=` +
    createHmac("sha256", secret)
      .update(`${ts}:${payload.toString("utf8")}`)
      .digest("hex")

  assert.deepEqual(parsePaddleSignature("ts=1700000000;h1=abc123"), {
    ts: 1700000000,
    signatures: ["abc123"],
  })
  assert.equal(parsePaddleSignature("h1=abc123"), null)

  assert.equal(
    verifyPaddleSignature({
      secret: PADDLE_SECRET,
      rawBody: body,
      header: sign(now),
      toleranceSeconds: 300,
      nowSeconds: now,
    }),
    true,
  )
  assert.equal(
    verifyPaddleSignature({
      secret: PADDLE_SECRET,
      rawBody: Buffer.from('{"event_id":"tampered"}'),
      header: sign(now),
      toleranceSeconds: 300,
      nowSeconds: now,
    }),
    false,
  )
  assert.equal(
    verifyPaddleSignature({
      secret: PADDLE_SECRET,
      rawBody: body,
      header: sign(now - 400),
      toleranceSeconds: 300,
      nowSeconds: now,
    }),
    false,
  )
})

test("paddle payload parsing extracts invoice metadata and subscription refs", () => {
  const payload = {
    event_id: "evt_1",
    event_type: "transaction.completed",
    data: {
      id: "txn_1",
      subscription_id: "sub_1",
      custom_data: {
        organization_id: "org_1",
        invoice_id: "inv_1",
        plan_key: "growth",
        interval: "monthly",
      },
      details: { totals: { total: "7900", currency_code: "USD" } },
    },
  }
  const event = parsePaddleEvent(payload, Buffer.from(JSON.stringify(payload)))

  assert.equal(event.eventId, "evt_1")
  assert.equal(event.providerRef, "txn_1")
  assert.equal(event.providerSubscriptionRef, "sub_1")
  assert.equal(event.amountMinor, 7900)
  assert.equal(event.currency, "USD")
  assert.equal(event.outcome, "paid")
  assert.deepEqual(event.customData, {
    organizationId: "org_1",
    invoiceId: "inv_1",
    planKey: "growth",
    interval: "monthly",
  })

  const subscriptionEvent = parsePaddleEvent(
    {
      event_id: "evt_2",
      event_type: "subscription.canceled",
      data: {
        id: "sub_2",
        status: "canceled",
        custom_data: { organization_id: "org_1" },
        current_billing_period: {
          starts_at: "2026-01-01T00:00:00.000Z",
          ends_at: "2026-02-01T00:00:00.000Z",
        },
      },
    },
    Buffer.from("{}"),
  )
  assert.equal(subscriptionEvent.providerRef, null)
  assert.equal(subscriptionEvent.providerSubscriptionRef, "sub_2")
  assert.equal(subscriptionEvent.subscriptionStatus, "canceled")
  assert.equal(subscriptionEvent.outcome, "cancelled")
  assert.equal(subscriptionEvent.periodEnd?.toISOString(), "2026-02-01T00:00:00.000Z")
})

test("uddokta webhook parsing accepts form bodies but never asserts paid", async () => {
  configured()
  const raw = Buffer.from(
    "invoice_id=INV-1&payment_id=PAY-1&status=COMPLETED&metadata=" +
      encodeURIComponent(
        JSON.stringify({
          organization_id: "org_1",
          invoice_id: "inv_1",
          plan_key: "growth",
          interval: "monthly",
        }),
      ),
  )

  const event = await uddoktapayProvider.verifyWebhook(
    {},
    raw,
    billingConfig(),
  )

  assert.equal(event.providerRef, "INV-1")
  assert.equal(event.eventId, "PAY-1")
  assert.equal(event.outcome, "ignored")
  assert.deepEqual(event.customData, {
    organizationId: "org_1",
    invoiceId: "inv_1",
    planKey: "growth",
    interval: "monthly",
  })
})

test("period arithmetic clamps month ends and extends by interval", () => {
  const jan31 = new Date("2026-01-31T10:00:00.000Z")
  assert.equal(addMonths(jan31, 1).toISOString(), "2026-02-28T10:00:00.000Z")
  assert.equal(
    addInterval(jan31, "yearly").toISOString(),
    "2027-01-31T10:00:00.000Z",
  )
  assert.equal(
    addDays(new Date("2026-01-01T00:00:00.000Z"), 7).toISOString(),
    "2026-01-08T00:00:00.000Z",
  )
})

test("access evaluation covers full, grace, read-only and blocked", () => {
  const now = new Date("2026-06-01T00:00:00.000Z")

  assert.equal(
    evaluateSubscriptionAccess(null, now, 7).access,
    "blocked",
  )

  assert.equal(
    evaluateSubscriptionAccess(
      subscription({
        status: "trial",
        trialEndsAt: new Date("2026-06-10T00:00:00.000Z"),
      }),
      now,
      7,
    ).access,
    "full",
  )

  const grace = evaluateSubscriptionAccess(
    subscription({
      status: "trial",
      trialEndsAt: new Date("2026-05-30T00:00:00.000Z"),
    }),
    now,
    7,
  )
  assert.equal(grace.access, "grace")
  assert.equal(grace.warning, true)

  const expired = evaluateSubscriptionAccess(
    subscription({
      status: "active",
      currentPeriodEnd: new Date("2026-05-01T00:00:00.000Z"),
    }),
    now,
    7,
  )
  assert.equal(expired.status, "expired")
  assert.equal(expired.access, "blocked")

  const cancelled = evaluateSubscriptionAccess(
    subscription({
      status: "cancelled",
      currentPeriodEnd: new Date("2026-06-15T00:00:00.000Z"),
      cancelledAt: new Date("2026-05-20T00:00:00.000Z"),
    }),
    now,
    7,
  )
  assert.equal(cancelled.access, "full")

  const cancelledGrace = evaluateSubscriptionAccess(
    subscription({
      status: "cancelled",
      currentPeriodEnd: new Date("2026-05-29T00:00:00.000Z"),
    }),
    now,
    7,
  )
  assert.equal(cancelledGrace.access, "read_only")
})

test("plan catalogue exposes BDT and USD prices for both intervals", () => {
  const plan = getPlan("Growth")
  assert.ok(plan)
  assert.equal(plan.key, "growth")
  const monthly = priceFor(plan, "monthly", "USD")
  const yearly = priceFor(plan, "yearly", "BDT")
  assert.ok(monthly)
  assert.ok(yearly)
  assert.ok(monthly.amountMinor > 0)
  assert.ok(yearly.amountMinor > 0)
  assert.equal(priceFor(plan, "monthly", "BDT")?.paddlePriceId, null)
})
