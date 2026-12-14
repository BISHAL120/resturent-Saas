import assert from "node:assert/strict"
import { test } from "vitest"

import { AppError, isAppError, statusFor } from "@/lib/platform/errors"

test("every error code maps to a stable HTTP status", () => {
  const expected: Record<string, number> = {
    VALIDATION_ERROR: 400,
    UNAUTHENTICATED: 401,
    FORBIDDEN: 403,
    SUBSCRIPTION_INACTIVE: 403,
    TENANT_NOT_FOUND: 404,
    NOT_FOUND: 404,
    GONE: 410,
    STATE_CONFLICT: 409,
    DUPLICATE: 409,
    IDEMPOTENCY_CONFLICT: 409,
    PAYLOAD_TOO_LARGE: 413,
    UNSUPPORTED_MEDIA_TYPE: 415,
    RATE_LIMITED: 429,
    INTERNAL: 500,
  }
  for (const [code, status] of Object.entries(expected)) {
    assert.equal(statusFor(code as never), status, code)
  }
})

test("AppError carries code, status, message and details", () => {
  const error = new AppError("NOT_FOUND", "Ticket not found", { id: "x" })
  assert.equal(error.code, "NOT_FOUND")
  assert.equal(error.status, 404)
  assert.equal(error.message, "Ticket not found")
  assert.deepEqual(error.details, { id: "x" })
  assert.equal(error.name, "AppError")
  assert.equal(isAppError(error), true)
  assert.equal(isAppError(new Error("plain")), false)
  assert.equal(isAppError(null), false)
})
