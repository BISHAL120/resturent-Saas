import assert from "node:assert/strict"
import { test } from "node:test"

import {
  canAccept,
  canCancel,
  canReadyItem,
  canServeItem,
  canStartItem,
  priceOrder,
  statusFromItems,
} from "../../modules/orders/orders.rules"

test("priceOrder applies per-line tax, service charge and adjustments", () => {
  const result = priceOrder(
    [
      {
        menuItemId: "mi_1",
        name: "Steak",
        station: "Grill",
        unitPriceMinor: 1000,
        quantity: 2,
      },
      {
        menuItemId: "mi_2",
        name: "Tea",
        station: "Bar",
        unitPriceMinor: 250,
        quantity: 1,
      },
    ],
    { taxRateBps: 825, serviceChargeBps: 1000 },
    100,
    50,
  )

  assert.equal(result.lines[0]?.lineSubtotalMinor, 2000)
  assert.equal(result.lines[0]?.lineTaxMinor, 165)
  assert.equal(result.lines[1]?.lineTaxMinor, 21)
  assert.equal(result.subtotalMinor, 2250)
  assert.equal(result.taxMinor, 186)
  assert.equal(result.serviceChargeMinor, 225)
  assert.equal(result.totalMinor, 2250 + 186 + 225 + 50 - 100)
})

test("priceOrder rejects negative adjustments", () => {
  assert.throws(
    () =>
      priceOrder(
        [{ menuItemId: "a", name: "A", station: "Main", unitPriceMinor: 100, quantity: 1 }],
        { taxRateBps: 0, serviceChargeBps: 0 },
        -1,
      ),
    RangeError,
  )
})

test("order state machine allows only valid transitions", () => {
  assert.equal(canAccept("submitted"), true)
  assert.equal(canAccept("accepted"), false)
  assert.equal(canCancel("submitted"), true)
  assert.equal(canCancel("ready"), true)
  assert.equal(canCancel("served"), false)
  assert.equal(canCancel("cancelled"), false)
  assert.equal(canStartItem("pending", "accepted"), true)
  assert.equal(canStartItem("pending", "submitted"), false)
  assert.equal(canStartItem("ready", "accepted"), false)
  assert.equal(canReadyItem("preparing"), true)
  assert.equal(canReadyItem("pending"), false)
  assert.equal(canServeItem("ready"), true)
  assert.equal(canServeItem("preparing"), false)
})

test("statusFromItems derives the order status", () => {
  assert.equal(statusFromItems([]), null)
  assert.equal(statusFromItems(["pending", "pending"]), null)
  assert.equal(statusFromItems(["preparing", "pending"]), "preparing")
  assert.equal(statusFromItems(["ready", "served"]), "ready")
  assert.equal(statusFromItems(["served", "served"]), "served")
})
