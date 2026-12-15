import assert from "node:assert/strict"
import { test } from "node:test"

import {
  GUEST_PAYMENT_METHODS,
  guestPaymentCopy,
  guestPaymentMethodFor,
} from "../../lib/guest-payment"

test("guest checkout offers manual payment methods only", () => {
  assert.deepEqual([...GUEST_PAYMENT_METHODS], ["counter", "cash_on_delivery"])
  assert.equal(
    (GUEST_PAYMENT_METHODS as readonly string[]).includes("online"),
    false
  )
})

test("guest payment copy never points to a hosted gateway", () => {
  for (const channel of ["dine_in", "takeaway", "delivery"] as const) {
    const copy = guestPaymentCopy(channel)
    assert.doesNotMatch(
      copy.title + " " + copy.description,
      /uddoktapay|paddle|online|gateway/i
    )
  }
})

test("delivery orders pay on delivery; counter orders pay at the counter", () => {
  assert.equal(guestPaymentMethodFor("delivery"), "cash_on_delivery")
  assert.equal(guestPaymentMethodFor("dine_in"), "counter")
  assert.equal(guestPaymentMethodFor("takeaway"), "counter")

  assert.equal(guestPaymentCopy("delivery").title, "Pay on delivery")
  assert.equal(guestPaymentCopy("dine_in").title, "Pay at the counter")
  assert.equal(guestPaymentCopy("takeaway").title, "Pay at the counter")
})
