import assert from "node:assert/strict"
import { test } from "node:test"

import {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "../../lib/platform/pagination"

test("cursor round-trips through base64url", () => {
  const createdAt = new Date("2026-01-02T03:04:05.678Z")
  const encoded = encodeCursor({ createdAt, id: "ord_123" })
  assert.match(encoded, /^[A-Za-z0-9_-]+$/)
  const decoded = decodeCursor(encoded)
  assert.ok(decoded)
  assert.equal(decoded.id, "ord_123")
  assert.equal(decoded.createdAt.toISOString(), createdAt.toISOString())
})

test("invalid cursors decode to null", () => {
  assert.equal(decodeCursor(""), null)
  assert.equal(decodeCursor(undefined), null)
  assert.equal(decodeCursor("not-base64!"), null)
  assert.equal(decodeCursor(Buffer.from("no-separator").toString("base64url")), null)
  assert.equal(decodeCursor(Buffer.from("nope|id").toString("base64url")), null)
})

test("limitFrom clamps and defaults", () => {
  assert.equal(limitFrom(undefined), DEFAULT_LIMIT)
  assert.equal(limitFrom("0"), DEFAULT_LIMIT)
  assert.equal(limitFrom("-5"), DEFAULT_LIMIT)
  assert.equal(limitFrom("10"), 10)
  assert.equal(limitFrom("1000"), MAX_LIMIT)
})

test("afterCursor builds a keyset filter", () => {
  assert.deepEqual(afterCursor(null), {})
  const filter = afterCursor({
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    id: "ord_1",
  })
  assert.ok("OR" in filter)
})
