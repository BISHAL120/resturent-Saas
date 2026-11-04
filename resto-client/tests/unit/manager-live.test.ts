import assert from "node:assert/strict"
import { test } from "node:test"

import {
  filterOrders,
  floorSummary,
  minutesSince,
  statusTone,
} from "../../components/manager/live-format"

test("minutesSince clamps and tolerates bad dates", () => {
  const now = Date.parse("2026-01-01T12:00:00.000Z")
  assert.equal(minutesSince("2026-01-01T11:30:00.000Z", now), 30)
  assert.equal(minutesSince("2026-01-01T12:30:00.000Z", now), 0)
  assert.equal(minutesSince("not-a-date", now), 0)
})

test("filterOrders filters by status", () => {
  const orders = [
    { status: "submitted", placedAt: "2026-01-01T11:00:00.000Z" },
    { status: "accepted", placedAt: "2026-01-01T11:01:00.000Z" },
    { status: "submitted", placedAt: "2026-01-01T11:02:00.000Z" },
  ]
  assert.equal(filterOrders(orders, "all").length, 3)
  assert.equal(filterOrders(orders, "submitted").length, 2)
  assert.equal(filterOrders(orders, "ready").length, 0)
})

test("floorSummary counts statuses and the oldest session", () => {
  const now = Date.parse("2026-01-01T12:00:00.000Z")
  const summary = floorSummary(
    [
      { status: "occupied", session: { openedAt: "2026-01-01T11:40:00.000Z" } },
      { status: "occupied", session: { openedAt: "2026-01-01T11:30:00.000Z" } },
      { status: "free", session: null },
      { status: "cleaning", session: null },
      { status: "reserved", session: null },
    ],
    now,
  )
  assert.deepEqual(summary, {
    total: 5,
    occupied: 2,
    free: 1,
    cleaning: 1,
    oldestSessionMinutes: 30,
  })
})

test("statusTone distinguishes actionable statuses", () => {
  assert.notEqual(statusTone("submitted"), statusTone("ready"))
  assert.match(statusTone("cancelled"), /destructive/)
  assert.match(statusTone("served"), /muted/)
})
