import assert from "node:assert/strict"
import { test } from "node:test"

import {
  discountFor,
  isOfferActive,
  validateOffer,
} from "../../modules/offers/offers.rules"

const base = {
  type: "percent" as const,
  value: 10,
  minOrderMinor: 0,
  startsAt: null,
  endsAt: null,
  active: true,
  maxRedemptions: null,
  redemptionCount: 0,
}

test("discountFor applies percent and fixed values with a subtotal cap", () => {
  assert.equal(discountFor("percent", 10, 2000), 200)
  assert.equal(discountFor("percent", 100, 2000), 2000)
  assert.equal(discountFor("fixed", 500, 2000), 500)
  assert.equal(discountFor("fixed", 5000, 2000), 2000)
  assert.equal(discountFor("percent", 10, 0), 0)
})

test("isOfferActive respects window, flag and redemption cap", () => {
  const now = new Date("2026-01-01T12:00:00.000Z")
  assert.equal(isOfferActive(base, now), true)
  assert.equal(isOfferActive({ ...base, active: false }, now), false)
  assert.equal(
    isOfferActive({ ...base, startsAt: new Date("2026-01-02T00:00:00.000Z") }, now),
    false,
  )
  assert.equal(
    isOfferActive({ ...base, endsAt: new Date("2026-01-01T11:00:00.000Z") }, now),
    false,
  )
  assert.equal(
    isOfferActive({ ...base, maxRedemptions: 1, redemptionCount: 1 }, now),
    false,
  )
})

test("validateOffer checks the minimum order", () => {
  const now = new Date("2026-01-01T12:00:00.000Z")
  assert.equal(validateOffer({ ...base, minOrderMinor: 1500 }, 2000, now).ok, true)
  const low = validateOffer({ ...base, minOrderMinor: 2500 }, 2000, now)
  assert.equal(low.ok, false)
})
