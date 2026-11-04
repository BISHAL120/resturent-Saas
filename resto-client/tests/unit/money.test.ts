import assert from "node:assert/strict"
import { test } from "node:test"

import { applyBps, assertMinor, sumMinor } from "../../lib/platform/money"

test("applyBps rounds half up and stays integer", () => {
  assert.equal(applyBps(1000, 825), 83)
  assert.equal(applyBps(2400, 500), 120)
  assert.equal(applyBps(0, 825), 0)
  assert.equal(Number.isInteger(applyBps(12345, 1234)), true)
})

test("applyBps rejects fractional money and negative rates", () => {
  assert.throws(() => applyBps(10.5, 825), RangeError)
  assert.throws(() => applyBps(1000, -1), RangeError)
  assert.throws(() => applyBps(1000, 1.5), RangeError)
})

test("sumMinor adds integer amounts and rejects bad input", () => {
  assert.equal(sumMinor([100, 250, 0]), 350)
  assert.equal(sumMinor([]), 0)
  assert.throws(() => sumMinor([100, 1.5]), RangeError)
  assert.throws(() => assertMinor(Number.MAX_SAFE_INTEGER + 2), RangeError)
})
