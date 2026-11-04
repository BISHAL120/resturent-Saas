import assert from "node:assert/strict"
import { test } from "node:test"

import { rangeFor, rangeQuery } from "../../components/admin/report-range"

test("rangeFor today starts at UTC midnight", () => {
  const now = new Date("2026-01-02T15:30:00.000Z")
  const range = rangeFor("today", now)
  assert.equal(range.from, "2026-01-02T00:00:00.000Z")
  assert.equal(range.to, "2026-01-02T15:30:00.000Z")
})

test("rangeFor windows are exact and encoded for URLs", () => {
  const now = new Date("2026-01-31T00:00:00.000Z")
  const week = rangeFor("7d", now)
  assert.equal(week.from, "2026-01-24T00:00:00.000Z")
  const month = rangeFor("30d", now)
  assert.equal(month.from, "2026-01-01T00:00:00.000Z")

  const query = rangeQuery(week)
  assert.match(query, /^\?from=/)
  assert.equal(decodeURIComponent(query).includes(week.from), true)
})
