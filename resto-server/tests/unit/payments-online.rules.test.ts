import assert from "node:assert/strict"
import { createHmac } from "node:crypto"

import { afterEach, test } from "vitest"

import {
  majorToMinor,
  minorToMajorString,
  parsePaddleEvent,
  parsePaddleSignature,
  paymentsConfig,
  providerForCurrency,
  resetPaymentsConfigForTests,
  setPaymentsConfigForTests,
  uddoktapayProvider,
  verifyPaddleSignature,
} from "@/modules/payments-online"

const PADDLE_SECRET = "paddle-unit-secret"

afterEach(() => {
  resetPaymentsConfigForTests()
})

function configured(): void {
  setPaymentsConfigForTests({
    uddoktapay: { baseUrl: "https://uddokta.test", apiKey: "uddokta-key" },
    paddle: { apiKey: "paddle-key", webhookSecret: PADDLE_SECRET },
  })
}

test("currency routing sends BDT to UddoktaPay and USD to Paddle", () => {
  configured()
  assert.equal(providerForCurrency("BDT")?.id, "uddoktapay")
  assert.equal(providerForCurrency("USD")?.id, "paddle")

  setPaymentsConfigForTests({
    uddoktapay: { baseUrl: "", apiKey: "" },
    paddle: { apiKey: "" },
  })
  assert.equal(providerForCurrency("BDT"), null)
  assert.equal(providerForCurrency("USD"), null)
})

test("uddokta converts minor units to a major-unit string", () => {
  assert.equal(minorToMajorString(10050), "100.50")
  assert.equal(minorToMajorString(100), "1.00")
  assert.equal(minorToMajorString(0), "0.00")

  assert.equal(majorToMinor("100.50"), 10050)
  assert.equal(majorToMinor(100.5), 10050)
  assert.equal(majorToMinor("0.01"), 1)
  assert.equal(majorToMinor("not-an-amount"), undefined)
})

test("paddle signature parsing reads ts and h1", () => {
  const parsed = parsePaddleSignature("ts=1700000000;h1=abc123")
  assert.deepEqual(parsed, { ts: 1700000000, signatures: ["abc123"] })
  assert.equal(parsePaddleSignature("h1=abc123"), null)
  assert.equal(parsePaddleSignature("ts=abc;h1=abc123"), null)
})

test("paddle signature accepts a valid HMAC and rejects tampering/expiry", () => {
  const body = Buffer.from('{"event_id":"evt_1"}')
  const now = 1_760_000_000
  const sign = (ts: number, secret = PADDLE_SECRET, payload = body) =>
    `ts=${ts};h1=` +
    createHmac("sha256", secret)
      .update(`${ts}:${payload.toString("utf8")}`)
      .digest("hex")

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
      secret: "wrong-secret",
      rawBody: body,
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
      header: "ts=" + now + ";h1=not-hex",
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

test("paddle payload parsing extracts amounts, custom data and outcome", () => {
  const payload = {
    event_id: "evt_1",
    event_type: "transaction.completed",
    data: {
      id: "txn_1",
      custom_data: {
        order_id: "ord_1",
        organization_id: "org_1",
        attempt_id: "pat_1",
      },
      details: { totals: { total: "2165", currency_code: "USD" } },
    },
  }
  const event = parsePaddleEvent(payload, Buffer.from(JSON.stringify(payload)))

  assert.equal(event.eventId, "evt_1")
  assert.equal(event.eventType, "transaction.completed")
  assert.equal(event.providerRef, "txn_1")
  assert.equal(event.amountMinor, 2165)
  assert.equal(event.currency, "USD")
  assert.equal(event.outcome, "paid")
  assert.deepEqual(event.customData, {
    orderId: "ord_1",
    attemptId: "pat_1",
    organizationId: "org_1",
  })

  const failed = parsePaddleEvent(
    {
      event_id: "evt_2",
      event_type: "transaction.payment_failed",
      data: { items: [{ quantity: 2, price: { unit_price: { amount: "500" } } }] },
    },
    Buffer.from("{}"),
  )
  assert.equal(failed.outcome, "failed")
  assert.equal(failed.amountMinor, 1000)
})

test("uddokta webhook parsing accepts form bodies but never asserts paid", async () => {
  configured()
  const raw = Buffer.from(
    "invoice_id=INV-1&payment_id=PAY-1&status=COMPLETED&metadata=" +
      encodeURIComponent(
        JSON.stringify({ order_id: "ord_1", attempt_id: "pat_1" }),
      ),
  )

  const event = await uddoktapayProvider.verifyWebhook(
    {},
    raw,
    paymentsConfig(),
  )

  assert.equal(event.providerRef, "INV-1")
  assert.equal(event.eventId, "PAY-1")
  assert.equal(event.outcome, "ignored")
  assert.deepEqual(event.customData, {
    orderId: "ord_1",
    attemptId: "pat_1",
    organizationId: undefined,
  })
})
