import assert from "node:assert/strict"
import { test } from "node:test"

import {
  EMPTY_DELIVERY_ADDRESS,
  deliveryAddressPayload,
  deliveryStatusLabel,
  formatDeliveryAddress,
  isDeliveryAddressComplete,
} from "../../lib/delivery"

test("delivery address requires street, area and city", () => {
  assert.equal(isDeliveryAddressComplete(EMPTY_DELIVERY_ADDRESS), false)
  assert.equal(
    isDeliveryAddressComplete({
      ...EMPTY_DELIVERY_ADDRESS,
      line1: " 1 Demo Street ",
      area: "Gulshan",
      city: "Dhaka",
    }),
    true,
  )
})

test("deliveryAddressPayload trims and drops empty optional fields", () => {
  assert.deepEqual(
    deliveryAddressPayload({
      line1: " 1 Demo Street ",
      line2: "",
      area: " Gulshan ",
      city: " Dhaka ",
      postcode: " 1205 ",
      landmark: "",
    }),
    {
      line1: "1 Demo Street",
      area: "Gulshan",
      city: "Dhaka",
      postcode: "1205",
    },
  )
})

test("deliveryStatusLabel maps fulfilment states", () => {
  assert.equal(deliveryStatusLabel("pending"), "Awaiting courier")
  assert.equal(deliveryStatusLabel("assigned"), "Courier assigned")
  assert.equal(deliveryStatusLabel("out_for_delivery"), "Out for delivery")
  assert.equal(deliveryStatusLabel("delivered"), "Delivered")
  assert.equal(deliveryStatusLabel(null), "Delivery")
})

test("formatDeliveryAddress joins stored parts and ignores malformed data", () => {
  assert.equal(
    formatDeliveryAddress({
      line1: "1 Demo Street",
      area: "Gulshan",
      city: "Dhaka",
      landmark: "Blue gate",
    }),
    "1 Demo Street, Gulshan, Dhaka",
  )
  assert.equal(formatDeliveryAddress(null), null)
  assert.equal(formatDeliveryAddress("not-an-object"), null)
})
