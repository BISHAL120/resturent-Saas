import assert from "node:assert/strict"
import { test } from "node:test"

import {
  movementLabel,
  parseDelta,
  signedDelta,
  stockState,
} from "../../components/admin/inventory-format"

test("stockState flags quantities at or below the reorder level", () => {
  assert.equal(stockState(5, 10), "low")
  assert.equal(stockState(10, 10), "low")
  assert.equal(stockState(11, 10), "ok")
})

test("parseDelta accepts non-zero integers only", () => {
  assert.equal(parseDelta("25"), 25)
  assert.equal(parseDelta("-10"), -10)
  assert.equal(parseDelta("0"), null)
  assert.equal(parseDelta("1.5"), null)
  assert.equal(parseDelta("abc"), null)
  assert.equal(parseDelta(""), null)
})

test("movement labels and signed deltas render", () => {
  assert.equal(movementLabel("usage"), "Order usage")
  assert.equal(movementLabel("weird"), "weird")
  assert.equal(signedDelta(5), "+5")
  assert.equal(signedDelta(-5), "-5")
})
