import assert from "node:assert/strict"
import { test } from "node:test"

import {
  balanceOf,
  paymentStatusFor,
  refundableOf,
} from "../../modules/payments/payments.rules"

test("balance is total minus net paid", () => {
  assert.equal(balanceOf(2000, 0), 2000)
  assert.equal(balanceOf(2000, 500), 1500)
  assert.equal(balanceOf(2000, 2000), 0)
  assert.equal(balanceOf(2000, 2500), 0)
})

test("payment status derives from net paid and refunds", () => {
  assert.equal(paymentStatusFor(2000, 0, false), "unpaid")
  assert.equal(paymentStatusFor(2000, 500, false), "partial")
  assert.equal(paymentStatusFor(2000, 2000, false), "paid")
  assert.equal(paymentStatusFor(2000, 0, true), "refunded")
  assert.equal(paymentStatusFor(2000, 500, true), "partial")
})

test("refundable amount never goes negative", () => {
  assert.equal(refundableOf(1000, 0), 1000)
  assert.equal(refundableOf(1000, 400), 600)
  assert.equal(refundableOf(1000, 1200), 0)
})
