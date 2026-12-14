import assert from "node:assert/strict"
import { test } from "node:test"

import {
  PAYMENT_POLL_MAX_MS,
  isPaymentStatusTerminal,
  paymentBanner,
  providerHint,
  providerOptionLabel,
  providerPayLabel,
  shouldPollPayment,
} from "../../lib/payments"

test("provider labels are human readable for each gateway", () => {
  assert.equal(providerOptionLabel("uddoktapay"), "Pay online (UddoktaPay)")
  assert.equal(providerOptionLabel("paddle"), "Pay by card (Paddle)")
  assert.equal(providerOptionLabel(null), "Pay online")
  assert.equal(providerOptionLabel("unknown"), "Pay online")

  assert.equal(
    providerPayLabel("uddoktapay"),
    "Pay with bKash / Nagad / Rocket",
  )
  assert.equal(providerPayLabel("paddle"), "Pay by card (Paddle)")
  assert.equal(providerPayLabel(undefined), "Pay online")

  assert.equal(providerHint("uddoktapay"), "bKash, Nagad and Rocket")
  assert.equal(providerHint("paddle"), "Visa, Mastercard and other cards")
  assert.equal(providerHint(null), null)
})

test("a paid order wins over a failed return parameter", () => {
  const banner = paymentBanner({
    queryParam: "failed",
    orderPaymentStatus: "paid",
    attemptStatus: "pending",
  })
  assert.equal(banner.tone, "success")
  assert.equal(banner.polling, false)
  assert.equal(banner.canRetry, false)
})

test("a verified attempt marked paid is success", () => {
  const banner = paymentBanner({
    queryParam: "pending",
    orderPaymentStatus: "unpaid",
    attemptStatus: "paid",
  })
  assert.equal(banner.tone, "success")
})

test("a paid query parameter alone is never shown as success", () => {
  const banner = paymentBanner({
    queryParam: "paid",
    orderPaymentStatus: "unpaid",
    attemptStatus: null,
  })
  assert.equal(banner.tone, "info")
  assert.equal(banner.polling, true)
  assert.match(banner.title, /Confirming/)
})

test("pending and pending_review attempts poll for confirmation", () => {
  for (const status of ["pending", "pending_review"] as const) {
    const banner = paymentBanner({
      attemptStatus: status,
      orderPaymentStatus: "unpaid",
    })
    assert.equal(banner.tone, "info")
    assert.equal(banner.polling, true)
    assert.equal(banner.canRetry, false)
  }
})

test("polling expiry switches to a refresh-later message", () => {
  const banner = paymentBanner({
    queryParam: "pending",
    attemptStatus: "pending",
    orderPaymentStatus: "unpaid",
    pollingExpired: true,
  })
  assert.equal(banner.tone, "info")
  assert.equal(banner.polling, false)
  assert.match(banner.title, /Still confirming/)
})

test("failed and cancelled attempts offer a retry", () => {
  for (const status of ["failed", "cancelled"] as const) {
    const banner = paymentBanner({
      attemptStatus: status,
      orderPaymentStatus: "unpaid",
    })
    assert.equal(banner.tone, "error")
    assert.equal(banner.canRetry, true)
    assert.equal(banner.polling, false)
  }
})

test("a failed return parameter with no attempt offers a retry", () => {
  const banner = paymentBanner({
    queryParam: "failed",
    orderPaymentStatus: "unpaid",
    attemptStatus: null,
  })
  assert.equal(banner.tone, "error")
  assert.equal(banner.canRetry, true)
})

test("no payment signal renders no banner", () => {
  assert.equal(paymentBanner({ orderPaymentStatus: "unpaid" }).tone, "none")
})

test("terminal statuses stop polling", () => {
  assert.equal(isPaymentStatusTerminal("paid"), true)
  assert.equal(isPaymentStatusTerminal("failed"), true)
  assert.equal(isPaymentStatusTerminal("cancelled"), true)
  assert.equal(isPaymentStatusTerminal("pending"), false)
  assert.equal(isPaymentStatusTerminal("pending_review"), false)
  assert.equal(isPaymentStatusTerminal(null), false)
})

test("polling continues only inside the max window and before a terminal state", () => {
  const startedAt = 1_000

  assert.equal(
    shouldPollPayment({
      attemptStatus: "pending",
      startedAt,
      now: startedAt + 1_000,
    }),
    true,
  )
  assert.equal(
    shouldPollPayment({
      attemptStatus: undefined,
      startedAt,
      now: startedAt + 1_000,
    }),
    true,
  )
  assert.equal(
    shouldPollPayment({
      attemptStatus: "pending",
      startedAt,
      now: startedAt + PAYMENT_POLL_MAX_MS,
    }),
    false,
  )
  assert.equal(
    shouldPollPayment({
      attemptStatus: "paid",
      startedAt,
      now: startedAt + 1_000,
    }),
    false,
  )
  assert.equal(
    shouldPollPayment({
      attemptStatus: "failed",
      startedAt,
      now: startedAt + 1_000,
    }),
    false,
  )
})
