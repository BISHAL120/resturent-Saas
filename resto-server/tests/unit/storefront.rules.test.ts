import assert from "node:assert/strict"
import { test } from "vitest"

import type { OpeningHours } from "@/modules/floor/branch-profile"
import { computeOpenStatus } from "@/modules/storefront/storefront.rules"

const mondayNoon = new Date("2026-01-05T12:00:00.000Z")
const monday09 = "2026-01-05T09:00:00.000Z"
const tuesday09 = "2026-01-06T09:00:00.000Z"

const weekdays: OpeningHours = {
  mon: { open: "09:00", close: "22:00" },
  tue: { open: "09:00", close: "22:00" },
}

function status(
  now: Date,
  hours: OpeningHours,
  acceptingOrders = true,
  timeZone = "UTC",
) {
  return computeOpenStatus({ now, timeZone, hours, acceptingOrders })
}

test("open during today's hours", () => {
  const result = status(mondayNoon, weekdays)
  assert.equal(result.isOpen, true)
  assert.equal(result.status, "open")
  assert.equal(result.reason, "accepting_orders")
  assert.equal(result.nextOpenAt, null)
  assert.deepEqual(result.today, { open: "09:00", close: "22:00" })
})

test("closed before opening reports today's next open", () => {
  const result = status(new Date("2026-01-05T07:00:00.000Z"), weekdays)
  assert.equal(result.isOpen, false)
  assert.equal(result.status, "closed")
  assert.equal(result.reason, "outside_hours")
  assert.equal(result.nextOpenAt, monday09)
})

test("closed after closing reports the next opening day", () => {
  const result = status(new Date("2026-01-05T23:00:00.000Z"), weekdays)
  assert.equal(result.reason, "outside_hours")
  assert.equal(result.nextOpenAt, tuesday09)
})

test("a day without hours is closed_today", () => {
  const result = status(mondayNoon, { tue: { open: "09:00", close: "22:00" } })
  assert.equal(result.reason, "closed_today")
  assert.equal(result.nextOpenAt, tuesday09)
})

test("no configured hours is no_hours", () => {
  const result = status(mondayNoon, {})
  assert.equal(result.reason, "no_hours")
  assert.equal(result.nextOpenAt, null)
})

test("acceptingOrders false closes an otherwise-open branch", () => {
  const result = status(mondayNoon, weekdays, false)
  assert.equal(result.isOpen, false)
  assert.equal(result.reason, "not_accepting_orders")
  assert.equal(result.nextOpenAt, tuesday09)
})

test("overnight hours stay open after midnight", () => {
  const overnight: OpeningHours = { mon: { open: "20:00", close: "02:00" } }
  const earlyMorning = status(new Date("2026-01-05T01:00:00.000Z"), overnight)
  assert.equal(earlyMorning.isOpen, true)

  const midday = status(mondayNoon, overnight)
  assert.equal(midday.isOpen, false)
  assert.equal(midday.nextOpenAt, "2026-01-05T20:00:00.000Z")
})

test("timezone drives the weekday and clock", () => {
  // 2026-01-05T12:00Z is 18:00 in Asia/Dhaka (Monday).
  const result = status(mondayNoon, weekdays, true, "Asia/Dhaka")
  assert.equal(result.isOpen, true)
})
