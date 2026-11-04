import assert from "node:assert/strict"
import { test } from "node:test"

import {
  resetRateLimits,
  takeToken,
} from "../../lib/platform/rate-limit"

test("token bucket allows the limit then rejects", () => {
  resetRateLimits()
  const now = 1_000_000
  assert.equal(takeToken("k", 2, 60_000, now).ok, true)
  assert.equal(takeToken("k", 2, 60_000, now).ok, true)
  const denied = takeToken("k", 2, 60_000, now)
  assert.equal(denied.ok, false)
  assert.equal(denied.remaining, 0)
  assert.ok(denied.retryAfterSeconds >= 1)
})

test("window resets after the interval and keys are independent", () => {
  resetRateLimits()
  const start = 5_000_000
  assert.equal(takeToken("a", 1, 1_000, start).ok, true)
  assert.equal(takeToken("a", 1, 1_000, start).ok, false)
  assert.equal(takeToken("b", 1, 1_000, start).ok, true)
  assert.equal(takeToken("a", 1, 1_000, start + 1_001).ok, true)
})
