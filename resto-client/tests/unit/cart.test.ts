import assert from "node:assert/strict"
import { test } from "node:test"

import { cartCount, cartLines, cartSubtotal, stepCart } from "../../lib/cart"

const menu = [
  { id: "a", priceMinor: 1000 },
  { id: "b", priceMinor: 250 },
]

test("cart helpers count, price and serialize lines", () => {
  const items = { a: 2, b: 1 }
  assert.equal(cartCount(items), 3)
  assert.equal(cartSubtotal(items, menu), 2250)
  assert.deepEqual(cartLines(items), [
    { menuItemId: "a", quantity: 2 },
    { menuItemId: "b", quantity: 1 },
  ])
})

test("stepCart adds, removes and caps quantities", () => {
  assert.deepEqual(stepCart({}, "a", 1), { a: 1 })
  assert.deepEqual(stepCart({ a: 1 }, "a", -1), {})
  assert.deepEqual(stepCart({ a: 20 }, "a", 1), { a: 20 })
  assert.deepEqual(stepCart({ a: 1 }, "b", 2), { a: 1, b: 2 })
})
