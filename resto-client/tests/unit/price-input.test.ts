import assert from "node:assert/strict"
import { test } from "node:test"

import { minorToPrice, priceToMinor } from "../../lib/price-input"

test("priceToMinor parses decimal input into minor units", () => {
  assert.equal(priceToMinor("10"), 1000)
  assert.equal(priceToMinor("10.5"), 1050)
  assert.equal(priceToMinor("10.05"), 1005)
  assert.equal(priceToMinor(" 1,234.56 "), 123456)
  assert.equal(priceToMinor("0"), 0)
})

test("priceToMinor rejects invalid input", () => {
  assert.equal(priceToMinor(""), null)
  assert.equal(priceToMinor("abc"), null)
  assert.equal(priceToMinor("1.234"), null)
  assert.equal(priceToMinor("-5"), null)
  assert.equal(priceToMinor("1."), 100)
})

test("minorToPrice formats minor units", () => {
  assert.equal(minorToPrice(1000), "10.00")
  assert.equal(minorToPrice(1234), "12.34")
  assert.equal(minorToPrice(0), "0.00")
})
