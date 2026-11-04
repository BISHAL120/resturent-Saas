import assert from "node:assert/strict"
import { test } from "node:test"

import {
  categorySlug,
  isVisibleToGuests,
  parseSoldOutUntil,
} from "../../modules/catalog/catalog.rules"

test("categorySlug normalizes names and strips unsafe characters", () => {
  assert.equal(categorySlug("Starters & Small Plates"), "starters-small-plates")
  assert.equal(categorySlug("  Café  Crème!  "), "cafe-creme")
  assert.equal(categorySlug("---"), "")
  assert.equal(categorySlug("A".repeat(80)).length <= 60, true)
})

test("parseSoldOutUntil validates dates and clears them when available", () => {
  assert.equal(parseSoldOutUntil(true, "2026-01-01T00:00:00.000Z"), null)
  assert.equal(parseSoldOutUntil(false, null), null)
  const date = parseSoldOutUntil(false, "2026-01-01T00:00:00.000Z")
  assert.ok(date instanceof Date)
  assert.throws(() => parseSoldOutUntil(false, "not-a-date"), RangeError)
})

test("isVisibleToGuests hides unavailable and still-sold-out items", () => {
  const now = new Date("2026-01-01T12:00:00.000Z")
  assert.equal(isVisibleToGuests({ available: true, soldOutUntil: null }, now), true)
  assert.equal(isVisibleToGuests({ available: false, soldOutUntil: null }, now), false)
  assert.equal(
    isVisibleToGuests(
      { available: true, soldOutUntil: new Date("2026-01-01T13:00:00.000Z") },
      now,
    ),
    false,
  )
  assert.equal(
    isVisibleToGuests(
      { available: true, soldOutUntil: new Date("2026-01-01T11:00:00.000Z") },
      now,
    ),
    true,
  )
})
