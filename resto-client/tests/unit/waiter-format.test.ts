import assert from "node:assert/strict"
import { test } from "node:test"

import {
  canPay,
  cartQuantity,
  cartSubtotal,
  formatMoney,
  toOrderLines,
} from "../../components/waiter/live-format"

const items = [
  { id: "a", priceMinor: 1000, available: true },
  { id: "b", priceMinor: 250, available: true },
  { id: "c", priceMinor: 500, available: false },
]

test("cart helpers compute quantity, subtotal and order lines", () => {
  const cart = { a: 2, b: 1, c: 3 }
  assert.equal(cartQuantity(cart), 6)
  assert.equal(cartSubtotal(cart, items), 2250)
  assert.deepEqual(toOrderLines(cart), [
    { menuItemId: "a", quantity: 2 },
    { menuItemId: "b", quantity: 1 },
    { menuItemId: "c", quantity: 3 },
  ])
  assert.deepEqual(toOrderLines({ a: 0 }), [])
})

test("formatMoney renders a currency string", () => {
  assert.match(formatMoney(1234, "USD"), /\$/)
  assert.match(formatMoney(1234, "BDT"), /৳|BDT/)
})

test("canPay enforces positive amounts within the balance", () => {
  assert.equal(canPay(1000, 500), true)
  assert.equal(canPay(1000, 1000), true)
  assert.equal(canPay(1000, 1001), false)
  assert.equal(canPay(0, 1), false)
  assert.equal(canPay(1000, 0), false)
})
