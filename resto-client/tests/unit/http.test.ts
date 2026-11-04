import assert from "node:assert/strict"
import { test } from "node:test"
import { z } from "zod"

import {
  AppError,
  isAppError,
} from "../../lib/platform/errors"
import {
  assertSameOrigin,
  clientIp,
  parseWithSchema,
} from "../../lib/platform/http"

function request(url: string, headers: Record<string, string>, method = "POST") {
  return new Request(url, { method, headers })
}

test("same-origin mutations pass", () => {
  assert.doesNotThrow(() =>
    assertSameOrigin(
      request("https://acme.example.com/api/v1/test", {
        origin: "https://acme.example.com",
      }),
    ),
  )
  assert.doesNotThrow(() =>
    assertSameOrigin(
      request("https://acme.example.com/api/v1/test", {
        "sec-fetch-site": "same-origin",
      }),
    ),
  )
})

test("cross-origin and missing-origin mutations are rejected", () => {
  const attempts: Record<string, string>[] = [
    {},
    { origin: "https://evil.example" },
    { origin: "http://acme.example.com" },
    { origin: "not-a-url" },
  ]
  for (const headers of attempts) {
    assert.throws(
      () => assertSameOrigin(request("https://acme.example.com/api/v1/test", headers)),
      (error: unknown) => isAppError(error) && error.code === "FORBIDDEN",
    )
  }
})

test("x-forwarded-host is honoured for same-origin checks", () => {
  assert.doesNotThrow(() =>
    assertSameOrigin(
      request("http://127.0.0.1:3000/api/v1/test", {
        origin: "https://acme.example.com",
        "x-forwarded-host": "acme.example.com",
        "x-forwarded-proto": "https",
      }),
    ),
  )
})

test("parseWithSchema returns data or throws field errors", () => {
  const schema = z.object({ quantity: z.number().int().min(1) }).strict()
  assert.deepEqual(parseWithSchema(schema, { quantity: 2 }, "body"), { quantity: 2 })

  assert.throws(
    () => parseWithSchema(schema, { quantity: 0 }, "body"),
    (error: unknown) => {
      assert.ok(error instanceof AppError)
      assert.equal(error.code, "VALIDATION_ERROR")
      const fields = error.details?.["fields"] as Record<string, string>
      assert.ok(fields["quantity"])
      return true
    },
  )
})

test("clientIp prefers the first forwarded address", () => {
  assert.equal(
    clientIp(request("https://x.test", { "x-forwarded-for": "1.2.3.4, 5.6.7.8" })),
    "1.2.3.4",
  )
  assert.equal(
    clientIp(request("https://x.test", { "x-real-ip": "9.9.9.9" })),
    "9.9.9.9",
  )
  assert.equal(clientIp(request("https://x.test", {})), "unknown")
})
