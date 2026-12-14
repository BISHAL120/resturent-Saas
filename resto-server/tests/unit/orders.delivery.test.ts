import assert from "node:assert/strict"
import { test } from "vitest"

import {
  canAssignDelivery,
  canCompleteDelivery,
  canDispatchDelivery,
  deliveryAddressSchema,
  deliveryFeeFor,
  meetsDeliveryMinimum,
  normalizeDeliveryAddress,
} from "@/modules/orders/orders.delivery"
import { priceOrder } from "@/modules/orders/orders.rules"

const enabled = {
  deliveryEnabled: true,
  deliveryFeeMinor: 300,
  deliveryFreeAboveMinor: 3000,
}

test("deliveryFeeFor charges a flat fee and waives it at the free-above boundary", () => {
  assert.equal(deliveryFeeFor(0, enabled), 300)
  assert.equal(deliveryFeeFor(2999, enabled), 300)
  assert.equal(deliveryFeeFor(3000, enabled), 0)
  assert.equal(deliveryFeeFor(5000, enabled), 0)

  assert.equal(
    deliveryFeeFor(5000, { ...enabled, deliveryFreeAboveMinor: null }),
    300,
  )
  assert.equal(
    deliveryFeeFor(5000, { ...enabled, deliveryEnabled: false }),
    0,
  )
})

test("meetsDeliveryMinimum uses the inclusive boundary", () => {
  assert.equal(meetsDeliveryMinimum(999, 1000), false)
  assert.equal(meetsDeliveryMinimum(1000, 1000), true)
  assert.equal(meetsDeliveryMinimum(1500, 1000), true)
})

test("priceOrder adds the delivery fee without taxing or service-charging it", () => {
  const result = priceOrder(
    [
      {
        menuItemId: "mi_1",
        name: "Steak",
        station: "Grill",
        unitPriceMinor: 1000,
        quantity: 1,
      },
    ],
    { taxRateBps: 825, serviceChargeBps: 1000 },
    0,
    0,
    300,
  )

  assert.equal(result.subtotalMinor, 1000)
  assert.equal(result.taxMinor, 83)
  assert.equal(result.serviceChargeMinor, 100)
  assert.equal(result.deliveryFeeMinor, 300)
  assert.equal(result.totalMinor, 1000 + 83 + 100 + 300)
})

test("delivery address validation requires street, area and city", () => {
  const valid = deliveryAddressSchema.safeParse({
    line1: "1 Demo Street",
    area: "Gulshan",
    city: "Dhaka",
    landmark: "Blue gate",
  })
  assert.equal(valid.success, true)
  assert.deepEqual(normalizeDeliveryAddress(valid.data), valid.data)

  assert.equal(
    deliveryAddressSchema.safeParse({ line1: "1 Demo Street", city: "Dhaka" })
      .success,
    false,
  )
  assert.equal(
    deliveryAddressSchema.safeParse({
      line1: "1 Demo Street",
      area: "Gulshan",
      city: "Dhaka",
      courierNote: "not allowed",
    }).success,
    false,
  )
  assert.equal(normalizeDeliveryAddress(null), null)
})

test("delivery transition guards require ready + assigned then out-for-delivery", () => {
  assert.equal(canAssignDelivery("submitted", "pending"), true)
  assert.equal(canAssignDelivery("ready", "assigned"), true)
  assert.equal(canAssignDelivery("completed", "delivered"), false)
  assert.equal(canAssignDelivery("cancelled", "pending"), false)

  assert.equal(canDispatchDelivery("ready", "assigned"), true)
  assert.equal(canDispatchDelivery("accepted", "assigned"), false)
  assert.equal(canDispatchDelivery("ready", "pending"), false)
  assert.equal(canDispatchDelivery("ready", "out_for_delivery"), false)

  assert.equal(canCompleteDelivery("ready", "out_for_delivery"), true)
  assert.equal(canCompleteDelivery("ready", "assigned"), false)
  assert.equal(canCompleteDelivery("submitted", "out_for_delivery"), false)
})
