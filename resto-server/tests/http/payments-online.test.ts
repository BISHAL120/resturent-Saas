import { randomUUID } from "node:crypto"
import { createHmac } from "node:crypto"

import { afterEach, beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import {
  resetPaymentsConfigForTests,
  setPaymentsConfigForTests,
} from "@/modules/payments-online"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()
const PADDLE_SECRET = "paddle-webhook-test-secret"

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
  setPaymentsConfigForTests({
    publicBaseUrl: "https://client.test",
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
  resetPaymentsConfigForTests()
})

async function setupOrder(currency: "USD" | "BDT") {
  const tenant = await createSignedInTenant({ slug: "pay-tenant" })
  const branch = await createBranch(tenant.organizationId, {
    currency,
    taxRateBps: 0,
    serviceChargeBps: 0,
  })

  const category = await request(app)
    .post("/api/v1/admin/menu/categories")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ name: "Mains" })
  expect(category.status).toBe(201)

  const item = await request(app)
    .post("/api/v1/admin/menu/items")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({
      categoryId: category.body.data.id,
      name: "Dish",
      priceMinor: 1000,
    })
  expect(item.status).toBe(201)

  const placed = await request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Idempotency-Key", "online-order-" + randomUUID())
    .send({
      channel: "takeaway",
      guestName: "Guest",
      items: [{ menuItemId: item.body.data.id, quantity: 1 }],
    })
  expect(placed.status).toBe(201)

  const orderId = placed.body.data.order.id as string
  await prisma.order.update({ where: { id: orderId }, data: { currency } })

  return {
    tenant,
    branchId: branch.id,
    orderId,
    reference: placed.body.data.order.publicReference as string,
    token: placed.body.data.trackingToken as string,
    totalMinor: placed.body.data.order.totalMinor as number,
    currency,
  }
}

type Fixture = Awaited<ReturnType<typeof setupOrder>>

function tenantHeaders(fixture: Fixture) {
  return {
    host: tenantHost(fixture.tenant.slug),
    origin: tenantOrigin(fixture.tenant.slug),
  }
}

async function startOnline(fixture: Fixture) {
  const headers = tenantHeaders(fixture)
  return request(app)
    .post(
      `/api/v1/storefront/orders/${fixture.reference}/payments/online`,
    )
    .set("Host", headers.host)
    .set("Origin", headers.origin)
    .set("x-order-token", fixture.token)
    .send({ email: "guest@example.com" })
}

function paddleSignature(body: string, ts = Math.floor(Date.now() / 1000)) {
  const h1 = createHmac("sha256", PADDLE_SECRET)
    .update(`${ts}:${body}`)
    .digest("hex")
  return `ts=${ts};h1=${h1}`
}

function paddleEvent(input: {
  eventId: string
  eventType?: string
  orderId: string
  organizationId: string
  attemptId: string
  amountMinor: number
  currency: string
}) {
  return {
    event_id: input.eventId,
    event_type: input.eventType ?? "transaction.completed",
    data: {
      id: "txn_" + input.eventId,
      custom_data: {
        order_id: input.orderId,
        organization_id: input.organizationId,
        attempt_id: input.attemptId,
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

async function sendPaddleWebhook(body: unknown, signature?: string) {
  const raw = JSON.stringify(body)
  return request(app)
    .post("/api/v1/payments/webhooks/paddle")
    .set("content-type", "application/json")
    .set("Paddle-Signature", signature ?? paddleSignature(raw))
    .send(raw)
}

async function orderStatus(fixture: Fixture) {
  const response = await request(app)
    .get(`/api/v1/admin/orders/${fixture.orderId}`)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Cookie", fixture.tenant.cookie)
  expect(response.status).toBe(200)
  return response.body.data.paymentStatus as string
}

async function onlineLedger(fixture: Fixture) {
  return prisma.payment.findMany({
    where: { orderId: fixture.orderId, method: "online" },
    select: { id: true, reference: true, amountMinor: true },
  })
}

describe("online payments", () => {
  test("paddle checkout pays via a signed webhook and replays idempotently", async () => {
    const fixture = await setupOrder("USD")

    const options = await request(app)
      .get("/api/v1/storefront/payment-options")
      .set("Host", tenantHost(fixture.tenant.slug))
    expect(options.status).toBe(200)
    expect(options.body.data).toEqual({
      onlineEnabled: true,
      provider: "paddle",
      currency: "USD",
    })

    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    expect(started.body.data.provider).toBe("paddle")
    expect(started.body.data.status).toBe("pending")
    expect(started.body.data.checkoutUrl).toContain("https://paddle.test/")
    const attemptId = started.body.data.attemptId as string

    const checkoutCall = fetchCalls.find((call) =>
      call.url.endsWith("/transactions"),
    )
    expect(checkoutCall).toBeDefined()
    const headers = new Headers(checkoutCall!.init?.headers)
    expect(headers.get("authorization")).toBe("Bearer paddle-key")
    const checkoutBody = JSON.parse(String(checkoutCall!.init?.body))
    expect(checkoutBody.custom_data.attempt_id).toBe(attemptId)
    expect(checkoutBody.items[0].price.unit_price).toEqual({
      amount: "1000",
      currency_code: "USD",
    })

    const event = paddleEvent({
      eventId: "evt_paid_1",
      orderId: fixture.orderId,
      organizationId: fixture.tenant.organizationId,
      attemptId,
      amountMinor: fixture.totalMinor,
      currency: "USD",
    })

    const webhook = await sendPaddleWebhook(event)
    expect(webhook.status).toBe(200)
    expect(webhook.body.data.result).toBe("paid")

    expect(await orderStatus(fixture)).toBe("paid")
    const ledger = await onlineLedger(fixture)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]!.reference).toBe("online:" + attemptId)
    expect(ledger[0]!.amountMinor).toBe(fixture.totalMinor)

    const replay = await sendPaddleWebhook(event)
    expect(replay.status).toBe(200)
    expect(replay.body.data.duplicate).toBe(true)
    expect(await onlineLedger(fixture)).toHaveLength(1)

    const lateFailure = await sendPaddleWebhook(
      paddleEvent({
        eventId: "evt_late_failure",
        eventType: "transaction.payment_failed",
        orderId: fixture.orderId,
        organizationId: fixture.tenant.organizationId,
        attemptId,
        amountMinor: fixture.totalMinor,
        currency: "USD",
      }),
    )
    expect(lateFailure.status).toBe(200)
    expect(lateFailure.body.data.result).toBe("ignored_terminal")

    const attempt = await prisma.paymentAttempt.findUnique({
      where: { id: attemptId },
    })
    expect(attempt?.status).toBe("paid")

    const status = await request(app)
      .get(
        `/api/v1/storefront/orders/${fixture.reference}/payments/online/${attemptId}`,
      )
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", fixture.token)
    expect(status.status).toBe(200)
    expect(status.body.data.status).toBe("paid")
  })

  test("tampered paddle signatures and amount mismatches never pay", async () => {
    const fixture = await setupOrder("USD")
    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    const attemptId = started.body.data.attemptId as string

    const event = paddleEvent({
      eventId: "evt_tampered",
      orderId: fixture.orderId,
      organizationId: fixture.tenant.organizationId,
      attemptId,
      amountMinor: fixture.totalMinor,
      currency: "USD",
    })
    const raw = JSON.stringify(event)

    const tampered = await sendPaddleWebhook(
      event,
      paddleSignature(JSON.stringify({ ...event, event_id: "other" })),
    )
    expect(tampered.status).toBe(400)
    expect(tampered.body.error.code).toBe("VALIDATION_ERROR")

    expect(await orderStatus(fixture)).toBe("unpaid")
    expect(await onlineLedger(fixture)).toHaveLength(0)
    expect(
      (await prisma.paymentAttempt.findUnique({ where: { id: attemptId } }))
        ?.status,
    ).toBe("pending")

    const mismatch = await sendPaddleWebhook(
      paddleEvent({
        eventId: "evt_mismatch",
        orderId: fixture.orderId,
        organizationId: fixture.tenant.organizationId,
        attemptId,
        amountMinor: fixture.totalMinor - 1,
        currency: "USD",
      }),
    )
    expect(mismatch.status).toBe(200)
    expect(mismatch.body.data.result).toBe("rejected_mismatch")

    expect(await orderStatus(fixture)).toBe("unpaid")
    expect(await onlineLedger(fixture)).toHaveLength(0)
    expect(
      (await prisma.paymentAttempt.findUnique({ where: { id: attemptId } }))
        ?.status,
    ).toBe("pending_review")

    const recorded = await prisma.paymentEvent.findUnique({
      where: {
        provider_eventId: { provider: "paddle", eventId: "evt_mismatch" },
      },
      select: { result: true },
    })
    expect(recorded?.result).toBe("rejected_mismatch")

    // Keep the raw variable used so the signature above is clearly over a
    // different body than the one that was sent.
    expect(raw).toContain("evt_tampered")
  })

  test("uddokta callback stays pending_review without a completed verify, then pays on verify", async () => {
    const fixture = await setupOrder("BDT")

    const options = await request(app)
      .get("/api/v1/storefront/payment-options")
      .set("Host", tenantHost(fixture.tenant.slug))
    expect(options.body.data).toEqual({
      onlineEnabled: true,
      provider: "uddoktapay",
      currency: "BDT",
    })

    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    expect(started.body.data.provider).toBe("uddoktapay")
    const attemptId = started.body.data.attemptId as string

    const checkoutCall = fetchCalls.find((call) =>
      call.url.endsWith("/api/checkout-v2"),
    )
    expect(checkoutCall).toBeDefined()
    const checkoutBody = JSON.parse(String(checkoutCall!.init?.body))
    expect(checkoutBody.amount).toBe("10.00")
    expect(checkoutBody.currency).toBe("BDT")
    expect(checkoutBody.metadata.attempt_id).toBe(attemptId)

    const metadata = {
      order_id: fixture.orderId,
      attempt_id: attemptId,
      organization_id: fixture.tenant.organizationId,
    }

    const pending = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-1",
        payment_id: "PAY-1",
        status: "COMPLETED",
        amount: "10.00",
        metadata,
      })
    expect(pending.status).toBe(200)
    expect(pending.body.data.result).toBe("pending_review")

    expect(await orderStatus(fixture)).toBe("unpaid")
    expect(await onlineLedger(fixture)).toHaveLength(0)
    let attempt = await prisma.paymentAttempt.findUnique({
      where: { id: attemptId },
    })
    expect(attempt?.status).toBe("pending_review")
    expect(attempt?.providerRef).toBe("INV-1")

    const verifyCall = fetchCalls.find((call) =>
      call.url.endsWith("/api/verify-payment"),
    )
    expect(verifyCall).toBeDefined()
    expect(new Headers(verifyCall!.init?.headers).get("rt-uddoktapay-api-key")).toBe(
      "uddokta-key",
    )
    expect(JSON.parse(String(verifyCall!.init?.body))).toEqual({
      invoice_id: "INV-1",
    })

    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "10.00",
          invoice_id: "INV-1",
          metadata: { order_id: fixture.orderId },
        },
      },
    }

    const paid = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-1",
        payment_id: "PAY-2",
        status: "COMPLETED",
        amount: "10.00",
        metadata,
      })
    expect(paid.status).toBe(200)
    expect(paid.body.data.result).toBe("paid")

    expect(await orderStatus(fixture)).toBe("paid")
    const ledger = await onlineLedger(fixture)
    expect(ledger).toHaveLength(1)
    expect(ledger[0]!.reference).toBe("online:" + attemptId)

    attempt = await prisma.paymentAttempt.findUnique({ where: { id: attemptId } })
    expect(attempt?.status).toBe("paid")
    expect(attempt?.paidAt).toBeTruthy()

    const replay = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-1",
        payment_id: "PAY-2",
        status: "COMPLETED",
        amount: "10.00",
        metadata,
      })
    expect(replay.status).toBe(200)
    expect(replay.body.data.duplicate).toBe(true)
    expect(await onlineLedger(fixture)).toHaveLength(1)
  })

  test("uddokta verify with a different amount leaves the attempt unpaid", async () => {
    const fixture = await setupOrder("BDT")
    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    const attemptId = started.body.data.attemptId as string

    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "9.99",
          invoice_id: "INV-2",
        },
      },
    }

    const callback = await request(app)
      .post("/api/v1/payments/webhooks/uddoktapay")
      .set("content-type", "application/json")
      .send({
        invoice_id: "INV-2",
        payment_id: "PAY-3",
        status: "COMPLETED",
        amount: "10.00",
        metadata: { order_id: fixture.orderId, attempt_id: attemptId },
      })
    expect(callback.status).toBe(200)
    expect(callback.body.data.result).toBe("rejected_mismatch")

    expect(await orderStatus(fixture)).toBe("unpaid")
    expect(await onlineLedger(fixture)).toHaveLength(0)
    expect(
      (await prisma.paymentAttempt.findUnique({ where: { id: attemptId } }))
        ?.status,
    ).toBe("pending_review")
  })

  test("status polling verifies an UddoktaPay attempt server-side", async () => {
    const fixture = await setupOrder("BDT")
    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    const attemptId = started.body.data.attemptId as string

    // Simulate the provider binding an invoice before the first webhook.
    await prisma.paymentAttempt.update({
      where: { id: attemptId },
      data: { providerRef: "INV-3" },
    })
    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "10.00",
          invoice_id: "INV-3",
        },
      },
    }

    const status = await request(app)
      .get(
        `/api/v1/storefront/orders/${fixture.reference}/payments/online/${attemptId}`,
      )
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", fixture.token)
    expect(status.status).toBe(200)
    expect(status.body.data.status).toBe("paid")
    expect(await orderStatus(fixture)).toBe("paid")
    expect(await onlineLedger(fixture)).toHaveLength(1)
  })

  test("uddokta return verifies and redirects to the client order page", async () => {
    const fixture = await setupOrder("BDT")
    const started = await startOnline(fixture)
    expect(started.status).toBe(201)
    const attemptId = started.body.data.attemptId as string

    verifyResponse = {
      status: 200,
      body: {
        status: true,
        data: {
          status: "COMPLETED",
          amount: "10.00",
          invoice_id: "INV-4",
        },
      },
    }

    const returned = await request(app)
      .get(
        `/api/v1/payments/return/uddoktapay?attempt_id=${attemptId}&invoice_id=INV-4`,
      )
    expect(returned.status).toBe(302)
    expect(returned.headers.location).toBe(
      `https://client.test/tenant/${fixture.tenant.slug}/orders/${fixture.reference}?payment=paid`,
    )

    expect(await orderStatus(fixture)).toBe("paid")
    expect(await onlineLedger(fixture)).toHaveLength(1)
  })

  test("provider unavailable returns 422 and disables online options", async () => {
    const fixture = await setupOrder("USD")

    setPaymentsConfigForTests({
      publicBaseUrl: "https://client.test",
      fetch: fakeFetch,
      uddoktapay: { baseUrl: "", apiKey: "" },
      paddle: { apiKey: "", webhookSecret: "" },
    })

    const options = await request(app)
      .get("/api/v1/storefront/payment-options")
      .set("Host", tenantHost(fixture.tenant.slug))
    expect(options.status).toBe(200)
    expect(options.body.data).toEqual({
      onlineEnabled: false,
      provider: null,
      currency: "USD",
    })

    const started = await startOnline(fixture)
    expect(started.status).toBe(422)
    expect(started.body.error.code).toBe("PAYMENT_PROVIDER_UNAVAILABLE")
  })
})
