import assert from "node:assert/strict"
import { test } from "node:test"

import { deltaTone, formatDeltaPct } from "../../components/admin/branch-format"
import { rangeFor } from "../../components/admin/report-range"

test("formatDeltaPct renders signed percentages", () => {
  assert.equal(formatDeltaPct(null), "—")
  assert.equal(formatDeltaPct(Number.NaN), "—")
  assert.equal(formatDeltaPct(0), "0%")
  assert.equal(formatDeltaPct(12.34), "+12.3%")
  assert.equal(formatDeltaPct(100), "+100.0%")
  assert.equal(formatDeltaPct(-4), "-4.0%")
})

test("deltaTone maps direction to a tone", () => {
  assert.equal(deltaTone(null), "none")
  assert.equal(deltaTone(0.1), "up")
  assert.equal(deltaTone(-0.1), "down")
  assert.equal(deltaTone(0), "flat")
})

test("rangeFor supports the 90 day preset", () => {
  const now = new Date("2026-04-01T00:00:00.000Z")
  const range = rangeFor("90d", now)
  assert.equal(range.from, "2026-01-01T00:00:00.000Z")
  assert.equal(range.to, "2026-04-01T00:00:00.000Z")
})
