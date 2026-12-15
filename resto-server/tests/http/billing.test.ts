import { createHmac } from "node:crypto"

import { afterEach, beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import {
  resetBillingConfigForTests,
  resetBillingPlansForTests,
  setBillingConfigForTests,
  setBillingPlansForTests,
  type Plan,
} from "@/modules/billing"
import {
  createBranch,
  createSignedInTenant,
  type TestTenant,
} from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()
const PADDLE_SECRET = "paddle-billing-test-secret"
const DAY_MS = 86_400_000

const TEST_PLANS: Plan[] = [
  {
    key: "starter",
    name: "Starter",
    description: "Demo starter",
    features: ["One location"],
    trialDays: 14,
    graceDays: 7,
    prices: {
      monthly: {
        BDT: { amountMinor: 200_000, paddlePriceId: "pri_starter_monthly" },
        USD: { amountMinor: 2_900, paddlePriceId: "pri_starter_monthly" },
      },
      yearly: {
        BDT: { amountMinor: 2_000_000, paddlePriceId: "pri_starter_yearly" },
        USD: { amountMinor: 29_000, paddlePriceId: "pri_starter_yearly" },
      },
    },
  },
  {
    key: "growth",
    name: "Growth",
    description: "Demo growth",
    features: ["Multiple locations"],
    trialDays: 14,
    graceDays: 7,
    prices: {
      monthly: {
        BDT: { amountMinor: 400_000, paddlePriceId: "pri_growth_monthly" },
        USD: { amountMinor: 7_900, paddlePriceId: "pri_growth_monthly" },
      },
      yearly: {
        BDT: { amountMinor: 4_000_000, paddlePriceId: "pri_growth_yearly" },
        USD: { amountMinor: 79_000, paddlePriceId: "pri_growth_yearly" },
      },
    },
  },
]

type StubResponse = { status: number; body: unknown }

let verifyResponse: StubResponse
let fetchCalls: Array<{ url: string; init?: RequestInit }> = []
let transactionCounter = 0

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const fakeFetch: typeof fetch = async (input, init) => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url
  fetchCalls.push({ url, init })

  if (url.endsWith("/transactions")) {
    transactionCounter += 1
    return jsonResponse({
      data: {
        id: "txn_" + transactionCounter,
        checkout: { url: "https://paddle.test/checkout/" + transactionCounter },
      },
    })
  }
  if (url.endsWith("/api/checkout-v2")) {
    return jsonResponse({ status: true, payment_url: "https://uddokta.test/pay/INV" })
  }
  if (url.endsWith("/api/verify-payment")) {
    return jsonResponse(verifyResponse.body, verifyResponse.status)
  }
  if (url.includes("/subscriptions/") && url.endsWith("/cancel")) {
    return jsonResponse({ data: { status: "canceled" } })
  }
  return jsonResponse({ error: "not found" }, 404)
}

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
  fetchCalls = []
  transactionCounter = 0
  verifyResponse = {
    status: 200,
    body: { status: true, data: { status: "PENDING" } },
  }
  setBillingPlansForTests(TEST_PLANS)
  setBillingConfigForTests({
    publicBaseUrl: "https://api.test",
    returnUrl: "https://client.test/billing",
    fetch: fakeFetch,
    uddoktapay: {
      baseUrl: "https://uddokta.test",
      apiKey: "uddokta-key",
      checkoutPath: "/api/checkout-v2",
      verifyPath: "/api/verify-payment",
    },
    paddle: {
      apiKey: "paddle-key",
      webhookSecret: PADDLE_SECRET,
      apiBase: "https://sandbox-api.paddle.test",
      toleranceSeconds: 300,
    },
  })
})

afterEach(() => {
  resetBillingConfigForTests()
  resetBillingPlansForTests()
})

function tenantHeaders(tenant: TestTenant) {
  return {
    Host: tenantHost(tenant.slug),
    Origin: tenantOrigin(tenant.slug),
    Cookie: tenant.cookie,
  }
}

function paddleSignature(raw: string, ts = Math.floor(Date.now() / 1000)) {
  const h1 = createHmac("sha256", PADDLE_SECRET)
    .update(`${ts}:${raw}`)
    .digest("hex")
  return `ts=${ts};h1=${h1}`
}

function paddleTransactionEvent(input: {
  eventId: string
  eventType?: string
  organizationId: string
  invoiceId: string
  amountMinor: number
  currency: string
  subscriptionRef?: string
  planKey?: string
  interval?: string
}) {
  return {
    event_id: input.eventId,
    event_type: input.eventType ?? "transaction.completed",
    data: {
      id: "txn_" + input.eventId,
      subscription_id: input.subscriptionRef,
      custom_data: {
        organization_id: input.organizationId,
        invoice_id: input.invoiceId,
        plan_key: input.planKey ?? "growth",
        interval: input.interval ?? "monthly",
      },
      details: {
        totals: {
          total: String(input.amountMinor),
          currency_code: input.currency,
        },
      },
    },
  }
}

function paddleSubscriptionEvent(input: {
  eventId: string
  eventType: string
  organizationId: string
  subscriptionRef: string
  status: string
  periodEnd?: Date
}) {
  return {
    event_id: input.eventId,
    event_type: input.eventType,
    data: {
      id: input.subscriptionRef,
      status: input.status,
      custom_data: { organization_id: input.organizationId },
      current_billing_period: {
        starts_at: new Date().toISOString(),
        ends_at:
          input.periodEnd?.toISOString() ??
          new Date(Date.now() + 30 * DAY_MS).toISOString(),
      },
    },
  }
}

async function sendPaddle(body: unknown, signature?: string) {
  const raw = JSON.stringify(body)
  return request(app)
    .post("/api/v1/payments/webhooks/paddle")
    .set("content-type", "application/json")
    .set("Paddle-Signature", signature ?? paddleSignature(raw))
    .send(raw)
}

async function checkout(tenant: TestTenant, body: Record<string, unknown>) {
  return request(app)
    .post("/api/v1/admin/billing/checkout")
    .set(tenantHeaders(tenant))
    .send(body)
}

async function subscription(tenant: TestTenant) {
  const response = await request(app)
    .get("/api/v1/admin/billing/subscription")
    .set(tenantHeaders(tenant))
  expect(response.status).toBe(200)
  return response.body.data as {
    subscription: {
      status: string
      planKey: string
      interval: string
      currentPeriodEnd: string | null
    } | null
    access: { access: string; warning: boolean; status: string }
    invoices: Array<{
      id: string
      status: string
      amountMinor: number
      currency: string
      periodStart: string | null
    }>
  }
}

async function latestInvoice(organizationId: string) {
  return prisma.subscriptionInvoice.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
  })
}

describe("subscription billing", () => {
  test("lists plans and reads the current subscription with invoice history", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-read" })

    const plans = await request(app)
      .get("/api/v1/admin/billing/plans")
      .set(tenantHeaders(tenant))
    expect(plans.status).toBe(200)
    expect(plans.body.data.map((plan: { key: string }) => plan.key)).toEqual([
      "starter",
      "growth",
    ])
    expect(plans.body.data[1].prices.monthly.USD.amountMinor).toBe(7_900)

    const overview = await subscription(tenant)
    expect(overview.subscription).toMatchObject({
      planKey: "growth",
      interval: "monthly",
      status: "active",
    })
    expect(overview.access.access).toBe("full")
    expect(overview.invoices).toEqual([])
  })

  test("paddle checkout pays by signed webhook, extends the period and replays idempotently", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-paddle" })
    const before = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })

    const started = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(started.status).toBe(201)
    expect(started.body.data.provider).toBe("paddle")
    expect(started.body.data.checkoutUrl).toContain("https://paddle.test/")
    const invoiceId = started.body.data.invoiceId as string

    const transactionCall = fetchCalls.find((call) =>
      call.url.endsWith("/transactions"),
    )
    expect(transactionCall).toBeDefined()
    expect(
      new Headers(transactionCall!.init?.headers).get("authorization"),
    ).toBe("Bearer paddle-key")
    const checkoutBody = JSON.parse(String(transactionCall!.init?.body))
    expect(checkoutBody.items[0].price_id).toBe("pri_growth_monthly")
    expect(checkoutBody.custom_data.invoice_id).toBe(invoiceId)

    const event = paddleTransactionEvent({
      eventId: "evt_paddle_paid",
      organizationId: tenant.organizationId,
      invoiceId,
      amountMinor: 7_900,
      currency: "USD",
      subscriptionRef: "sub_paddle_1",
    })

    const paid = await sendPaddle(event)
    expect(paid.status).toBe(200)
    expect(paid.body.data.result).toBe("paid")

    const after = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(after?.status).toBe("active")
    expect(after?.provider).toBe("paddle")
    expect(after?.providerSubscriptionRef).toBe("sub_paddle_1")
    expect(after!.currentPeriodEnd!.getTime()).toBeGreaterThan(
      before!.currentPeriodEnd!.getTime(),
    )
    expect(after!.currentPeriodStart!.getTime()).toBe(
      before!.currentPeriodEnd!.getTime(),
    )

    const invoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    })
    expect(invoice?.status).toBe("paid")
    expect(invoice?.paidAt).toBeTruthy()
    expect(invoice?.amountMinor).toBe(7_900)

    const replay = await sendPaddle(event)
    expect(replay.status).toBe(200)
    expect(replay.body.data.duplicate).toBe(true)
    expect(replay.body.data.result).toBe("paid")

    const overview = await subscription(tenant)
    expect(overview.invoices).toHaveLength(1)
    expect(overview.invoices[0]!.status).toBe("paid")
  })

  test("paddle renewal without a checkout invoice records a paid invoice", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-renewal" })
    await prisma.subscription.updateMany({
      where: { organizationId: tenant.organizationId },
      data: {
        provider: "paddle",
        providerSubscriptionRef: "sub_renewal",
        currentPeriodEnd: new Date(Date.now() + 5 * DAY_MS),
      },
    })
    const before = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })

    const event = paddleTransactionEvent({
      eventId: "evt_renewal",
      organizationId: tenant.organizationId,
      invoiceId: "invoice-that-does-not-exist",
      amountMinor: 7_900,
      currency: "USD",
      subscriptionRef: "sub_renewal",
    })

    const paid = await sendPaddle(event)
    expect(paid.status).toBe(200)
    expect(paid.body.data.result).toBe("paid")

    const invoices = await prisma.subscriptionInvoice.findMany({
      where: { organizationId: tenant.organizationId },
    })
    expect(invoices).toHaveLength(1)
    expect(invoices[0]!.status).toBe("paid")
    expect(invoices[0]!.providerRef).toBe("txn_evt_renewal")

    const after = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(after!.currentPeriodStart!.getTime()).toBe(
      before!.currentPeriodEnd!.getTime(),
    )
    expect(after!.currentPeriodEnd!.getTime()).toBeGreaterThan(
      before!.currentPeriodEnd!.getTime(),
    )
  })

  test("trial becomes active on payment, then past_due and expired on non-payment", async () => {
    const tenant = await createSignedInTenant({
      slug: "billing-trial-lifecycle",
      subscriptionStatus: "trial",
    })

    const first = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(first.status).toBe(201)
    const firstInvoice = first.body.data.invoiceId as string

    const paid = await sendPaddle(
      paddleTransactionEvent({
        eventId: "evt_trial_paid",
        organizationId: tenant.organizationId,
        invoiceId: firstInvoice,
        amountMinor: 7_900,
        currency: "USD",
        subscriptionRef: "sub_trial_lifecycle",
      }),
    )
    expect(paid.body.data.result).toBe("paid")

    let stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("active")

    const second = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    const secondInvoice = second.body.data.invoiceId as string

    const failed = await sendPaddle(
      paddleTransactionEvent({
        eventId: "evt_trial_failed",
        eventType: "transaction.payment_failed",
        organizationId: tenant.organizationId,
        invoiceId: secondInvoice,
        amountMinor: 7_900,
        currency: "USD",
        subscriptionRef: "sub_trial_lifecycle",
      }),
    )
    expect(failed.body.data.result).toBe("failed")

    stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("past_due")
    expect(stored?.graceEndsAt).toBeTruthy()

    const failedInvoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: secondInvoice },
    })
    expect(failedInvoice?.status).toBe("failed")

    // A late failure for the already-paid invoice must not regress it.
    const late = await sendPaddle(
      paddleTransactionEvent({
        eventId: "evt_trial_late_failure",
        eventType: "transaction.payment_failed",
        organizationId: tenant.organizationId,
        invoiceId: firstInvoice,
        amountMinor: 7_900,
        currency: "USD",
      }),
    )
    expect(late.body.data.result).toBe("ignored_terminal")

    await prisma.subscription.updateMany({
      where: { organizationId: tenant.organizationId },
      data: {
        currentPeriodEnd: new Date(Date.now() - 10 * DAY_MS),
        graceEndsAt: new Date(Date.now() - DAY_MS),
      },
    })

    const overview = await subscription(tenant)
    expect(overview.access.access).toBe("blocked")
    stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("expired")
  })

  test("paddle amount mismatch is rejected and a bad signature returns 400", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-mismatch" })
    const started = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(started.status).toBe(201)
    const invoiceId = started.body.data.invoiceId as string

    const tampered = await sendPaddle(
      paddleTransactionEvent({
        eventId: "evt_tampered",
        organizationId: tenant.organizationId,
        invoiceId,
        amountMinor: 7_900,
        currency: "USD",
      }),
      paddleSignature('{"event_id":"different"}'),
    )
    expect(tampered.status).toBe(400)
    expect(tampered.body.error.code).toBe("VALIDATION_ERROR")

    const mismatch = await sendPaddle(
      paddleTransactionEvent({
        eventId: "evt_amount_mismatch",
        organizationId: tenant.organizationId,
        invoiceId,
        amountMinor: 7_899,
        currency: "USD",
      }),
    )
    expect(mismatch.status).toBe(200)
    expect(mismatch.body.data.result).toBe("rejected_mismatch")

    const invoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    })
    expect(invoice?.status).toBe("pending")
    const access = await subscription(tenant)
    expect(access.subscription?.status).toBe("active")
    expect(access.invoices[0]!.status).toBe("pending")
  })

  test("paddle subscription events map to past_due, active and cancelled", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-lifecycle" })
    await prisma.subscription.updateMany({
      where: { organizationId: tenant.organizationId },
      data: {
        provider: "paddle",
        providerSubscriptionRef: "sub_lifecycle",
      },
    })

    const pastDue = await sendPaddle(
      paddleSubscriptionEvent({
        eventId: "evt_past_due",
        eventType: "subscription.updated",
        organizationId: tenant.organizationId,
        subscriptionRef: "sub_lifecycle",
        status: "past_due",
      }),
    )
    expect(pastDue.body.data.result).toBe("subscription_past_due")

    let stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("past_due")
    expect(stored?.graceEndsAt).toBeTruthy()
    let overview = await subscription(tenant)
    expect(overview.access.access).toBe("grace")
    expect(overview.access.warning).toBe(true)

    const active = await sendPaddle(
      paddleSubscriptionEvent({
        eventId: "evt_active",
        eventType: "subscription.updated",
        organizationId: tenant.organizationId,
        subscriptionRef: "sub_lifecycle",
        status: "active",
      }),
    )
    expect(active.body.data.result).toBe("subscription_active")
    stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("active")

    const cancelled = await sendPaddle(
      paddleSubscriptionEvent({
        eventId: "evt_cancelled",
        eventType: "subscription.canceled",
        organizationId: tenant.organizationId,
        subscriptionRef: "sub_lifecycle",
        status: "canceled",
      }),
    )
    expect(cancelled.body.data.result).toBe("subscription_cancelled")
    stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("cancelled")
    expect(stored?.cancelledAt).toBeTruthy()
    overview = await subscription(tenant)
    expect(overview.access.access).toBe("full")
  })

  test("uddoktapay checkout stays pending until server-side verify pays it", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-uddokta" })
    const before = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })

    const started = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "BDT",
    })
    expect(started.status).toBe(201)
    expect(started.body.data.provider).toBe("uddoktapay")
    expect(started.body.data.amountMinor).toBe(400_000)
    const invoiceId = started.body.data.invoiceId as string

    const checkoutCall = fetchCalls.find((call) =>
      call.url.endsWith("/api/checkout-v2"),
    )
    expect(checkoutCall).toBeDefined()
    const checkoutBody = JSON.parse(String(checkoutCall!.init?.body))
    expect(checkoutBody.amount).toBe("4000.00")
    expect(checkoutBody.currency).toBe("BDT")
    expect(checkoutBody.metadata.invoice_id).toBe(invoiceId)

    const metadata = {
      organization_id: tenant.organizationId,
      invoice_id: invoiceId,
      plan_key: "growth",
      interval: "monthly",
    }

    const pending = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-BILL-1",
        payment_id: "PAY-BILL-1",
        status: "COMPLETED",
        amount: "4000.00",
        metadata,
      })
    expect(pending.status).toBe(200)
    expect(pending.body.data.result).toBe("pending_review")

    let invoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    })
    expect(invoice?.status).toBe("pending")
    expect(invoice?.providerRef).toBe("INV-BILL-1")

    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "4000.00",
          invoice_id: "INV-BILL-1",
          metadata,
        },
      },
    }

    const paid = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-BILL-1",
        payment_id: "PAY-BILL-2",
        status: "COMPLETED",
        amount: "4000.00",
        metadata,
      })
    expect(paid.status).toBe(200)
    expect(paid.body.data.result).toBe("paid")

    invoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    })
    expect(invoice?.status).toBe("paid")
    expect(invoice?.currency).toBe("BDT")

    const after = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(after?.status).toBe("active")
    expect(after?.currency).toBe("BDT")
    expect(after!.currentPeriodEnd!.getTime()).toBeGreaterThan(
      before!.currentPeriodEnd!.getTime(),
    )

    const replay = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-BILL-1",
        payment_id: "PAY-BILL-2",
        status: "COMPLETED",
        amount: "4000.00",
        metadata,
      })
    expect(replay.status).toBe(200)
    expect(replay.body.data.duplicate).toBe(true)
  })

  test("uddokta verify with a different amount leaves the invoice unpaid", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-uddokta-mismatch" })
    const started = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "BDT",
    })
    const invoiceId = started.body.data.invoiceId as string

    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "3999.99",
          invoice_id: "INV-BILL-2",
        },
      },
    }

    const callback = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-BILL-2",
        payment_id: "PAY-BILL-3",
        status: "COMPLETED",
        amount: "4000.00",
        metadata: {
          organization_id: tenant.organizationId,
          invoice_id: invoiceId,
        },
      })
    expect(callback.status).toBe(200)
    expect(callback.body.data.result).toBe("rejected_mismatch")

    const invoice = await prisma.subscriptionInvoice.findUnique({
      where: { id: invoiceId },
    })
    expect(invoice?.status).toBe("pending")
  })

  test("cancel runs at period end and keeps access until then", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-cancel" })
    const before = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })

    const cancelled = await request(app)
      .post("/api/v1/admin/billing/cancel")
      .set(tenantHeaders(tenant))
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.data.subscription.status).toBe("cancelled")
    expect(cancelled.body.data.access.access).toBe("full")

    const stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("cancelled")
    expect(stored?.cancelledAt).toBeTruthy()
    expect(stored?.currentPeriodEnd?.getTime()).toBe(
      before?.currentPeriodEnd?.getTime(),
    )

    await prisma.subscription.updateMany({
      where: { organizationId: tenant.organizationId },
      data: {
        currentPeriodEnd: new Date(Date.now() - 2 * DAY_MS),
        graceEndsAt: new Date(Date.now() - DAY_MS),
      },
    })
    const lapsed = await subscription(tenant)
    expect(lapsed.access.access).toBe("blocked")
  })

  test("trial expiry transitions lazily to grace and then expired", async () => {
    const tenant = await createSignedInTenant({
      slug: "billing-trial",
      subscriptionStatus: "trial",
      trialEnd: new Date(Date.now() - 2 * DAY_MS),
      periodEnd: new Date(Date.now() - 2 * DAY_MS),
      graceEndsAt: new Date(Date.now() + 3 * DAY_MS),
    })

    let overview = await subscription(tenant)
    expect(overview.access.access).toBe("grace")
    expect(overview.access.warning).toBe(true)
    expect(overview.access.status).toBe("trial")

    await prisma.subscription.updateMany({
      where: { organizationId: tenant.organizationId },
      data: { graceEndsAt: new Date(Date.now() - DAY_MS) },
    })

    overview = await subscription(tenant)
    expect(overview.access.access).toBe("blocked")
    const stored = await prisma.subscription.findFirst({
      where: { organizationId: tenant.organizationId },
    })
    expect(stored?.status).toBe("expired")
  })

  test("expired workspaces can read and renew but cannot mutate; guests still order", async () => {
    const tenant = await createSignedInTenant({
      slug: "billing-expired",
      subscriptionStatus: "expired",
      trialEnd: new Date(Date.now() - 30 * DAY_MS),
      periodEnd: new Date(Date.now() - 20 * DAY_MS),
      graceEndsAt: new Date(Date.now() - 10 * DAY_MS),
    })

    const mutation = await request(app)
      .patch("/api/v1/admin/settings")
      .set(tenantHeaders(tenant))
      .send({ name: "Renamed Bistro" })
    expect(mutation.status).toBe(403)
    expect(mutation.body.error.code).toBe("SUBSCRIPTION_EXPIRED")

    const read = await request(app)
      .get("/api/v1/admin/settings")
      .set(tenantHeaders(tenant))
    expect(read.status).toBe(200)

    const billing = await subscription(tenant)
    expect(billing.access.access).toBe("blocked")

    const checkoutAttempt = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(checkoutAttempt.status).toBe(201)

    const branch = await createBranch(tenant.organizationId)
    const category = await prisma.menuCategory.create({
      data: {
        organizationId: tenant.organizationId,
        name: "Mains",
        slug: "mains",
      },
    })
    const item = await prisma.menuItem.create({
      data: {
        organizationId: tenant.organizationId,
        categoryId: category.id,
        name: "Dish",
        priceMinor: 1_000,
        station: "Kitchen",
      },
    })
    const order = await request(app)
      .post("/api/v1/storefront/orders")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Idempotency-Key", "expired-guest-order")
      .send({
        channel: "takeaway",
        guestName: "Guest",
        items: [{ menuItemId: item.id, quantity: 1 }],
      })
    expect(order.status).toBe(201)
    expect(branch.id).toBeTruthy()
  })

  test("guest online checkout endpoints are gone", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-no-guest" })

    const options = await request(app)
      .get("/api/v1/storefront/payment-options")
      .set("Host", tenantHost(tenant.slug))
    expect(options.status).toBe(404)

    const start = await request(app)
      .post("/api/v1/storefront/orders/ORD-1/payments/online")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .send({})
    expect(start.status).toBe(404)
  })

  test("billing is Admin-only and scoped to the caller's organization", async () => {
    const admin = await createSignedInTenant({ slug: "billing-admin" })
    const waiter = await createSignedInTenant({
      slug: "billing-waiter",
      roles: ["Waiter"],
    })
    const kitchen = await createSignedInTenant({
      slug: "billing-kitchen",
      roles: ["Kitchen"],
    })
    const otherAdmin = await createSignedInTenant({ slug: "billing-other" })

    for (const tenant of [waiter, kitchen]) {
      const plans = await request(app)
        .get("/api/v1/admin/billing/plans")
        .set(tenantHeaders(tenant))
      expect(plans.status).toBe(403)
      expect(plans.body.error.code).toBe("FORBIDDEN")
    }

    const started = await checkout(admin, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(started.status).toBe(201)

    const other = await subscription(otherAdmin)
    expect(other.invoices).toEqual([])

    const invoice = await latestInvoice(admin.organizationId)
    expect(invoice?.organizationId).toBe(admin.organizationId)
  })

  test("checkout returns a clear 503 when the provider is not configured", async () => {
    const tenant = await createSignedInTenant({ slug: "billing-no-keys" })
    setBillingConfigForTests({
      publicBaseUrl: "https://api.test",
      fetch: fakeFetch,
      uddoktapay: { baseUrl: "", apiKey: "" },
      paddle: { apiKey: "", webhookSecret: "" },
    })

    const started = await checkout(tenant, {
      planKey: "growth",
      interval: "monthly",
      currency: "USD",
    })
    expect(started.status).toBe(503)
    expect(started.body.error.code).toBe("BILLING_PROVIDER_UNAVAILABLE")
  })
})
