import assert from "node:assert/strict"
import { afterEach, beforeEach, test } from "node:test"

import { NextRequest } from "next/server"

import { GET } from "../../app/api/[...path]/route"

const originalFetch = globalThis.fetch
const originalBase = process.env.EXPRESS_API_URL

let calls: Array<{ url: string; headers: Headers }> = []

beforeEach(() => {
  calls = []
  process.env.EXPRESS_API_URL = "http://api.test/base/"
  globalThis.fetch = (async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
    })
    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: [
        ["set-cookie", "a=1; Path=/; HttpOnly"],
        ["set-cookie", "b=2; Path=/; HttpOnly"],
      ],
    })
  }) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalBase === undefined) delete process.env.EXPRESS_API_URL
  else process.env.EXPRESS_API_URL = originalBase
})

test("proxy joins the configured base path and strips spoofable client IP headers", async () => {
  const request = new NextRequest(
    "http://tenant.localhost:3000/api/v1/health?check=1",
    {
      headers: {
        host: "tenant.localhost:3000",
        cookie: "rmp.session_token=test",
        origin: "http://tenant.localhost:3000",
        "x-forwarded-for": "1.2.3.4",
        "x-real-ip": "5.6.7.8",
        "x-forwarded-proto": "https",
      },
    },
  )

  const response = await GET(request)

  assert.equal(calls.length, 1)
  assert.equal(calls[0]?.url, "http://api.test/base/api/v1/health?check=1")
  assert.equal(calls[0]?.headers.get("cookie"), "rmp.session_token=test")
  assert.equal(calls[0]?.headers.get("x-forwarded-for"), null)
  assert.equal(calls[0]?.headers.get("x-real-ip"), null)
  assert.equal(calls[0]?.headers.get("x-forwarded-host"), "tenant.localhost:3000")
  assert.equal(calls[0]?.headers.get("x-forwarded-proto"), "http")
  assert.equal(response.status, 200)
  assert.deepEqual(response.headers.getSetCookie(), [
    "a=1; Path=/; HttpOnly",
    "b=2; Path=/; HttpOnly",
  ])
})

test("proxy returns a 502 when the Express server is unavailable", async () => {
  globalThis.fetch = (async () => {
    throw new Error("connection refused")
  }) as typeof fetch

  const response = await GET(
    new NextRequest("http://tenant.localhost:3000/api/v1/health", {
      headers: { host: "tenant.localhost:3000" },
    }),
  )

  assert.equal(response.status, 502)
  const body = (await response.json()) as {
    success: boolean
    error: { code: string }
  }
  assert.equal(body.success, false)
  assert.equal(body.error.code, "UPSTREAM_UNAVAILABLE")
})

test("proxy rejects paths outside /api", async () => {
  const response = await GET(
    new NextRequest("http://tenant.localhost:3000/admin", {
      headers: { host: "tenant.localhost:3000" },
    }),
  )

  assert.equal(response.status, 400)
  assert.equal(calls.length, 0)
})
