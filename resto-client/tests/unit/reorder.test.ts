import assert from "node:assert/strict"
import { test } from "node:test"

import { addReorderToCart } from "../../lib/reorder"

test("reorder merges available lines into the existing cart", () => {
  const result = addReorderToCart(
    { a: 1 },
    [
      { menuItemId: "a", name: "A", quantity: 2, available: true },
      { menuItemId: "b", name: "B", quantity: 1, available: true },
    ],
  )
  assert.deepEqual(result.items, { a: 3, b: 1 })
  assert.equal(result.added, 3)
  assert.deepEqual(result.skipped, [])
})

test("reorder skips unavailable and removed menu items", () => {
  const result = addReorderToCart(
    {},
    [
      { menuItemId: "b", name: "Sold out", quantity: 1, available: false },
      { menuItemId: null, name: "Removed item", quantity: 2, available: true },
      { menuItemId: "c", name: "C", quantity: 1, available: true },
    ],
  )
  assert.deepEqual(result.items, { c: 1 })
  assert.equal(result.added, 1)
  assert.deepEqual(result.skipped, ["Sold out", "Removed item"])
})

test("reorder caps lines at the cart maximum", () => {
  const result = addReorderToCart(
    { a: 18 },
    [{ menuItemId: "a", name: "A", quantity: 5, available: true }],
  )
  assert.deepEqual(result.items, { a: 20 })
  assert.equal(result.added, 2)

  const capped = addReorderToCart(
    { a: 20 },
    [{ menuItemId: "a", name: "A", quantity: 1, available: true }],
  )
  assert.deepEqual(capped.items, { a: 20 })
  assert.equal(capped.added, 0)
  assert.deepEqual(capped.skipped, ["A"])
})
