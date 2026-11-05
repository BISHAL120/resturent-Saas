import assert from "node:assert/strict"
import { test } from "node:test"

import { NextRequest } from "next/server"

import { proxy } from "../../proxy"

test("proxy attaches an enforced CSP with a nonce", async () => {
  const request = new NextRequest("http://acme.localhost:3000/admin")
  const response = await proxy(request)
  const csp = response.headers.get("content-security-policy")

  assert.ok(csp, "expected a CSP header")
  assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)
  assert.equal(response.headers.get("content-security-policy-report-only"), null)
  assert.match(csp, /frame-ancestors 'none'/)
  assert.match(csp, /object-src 'none'/)
})

test("proxy still blocks /tenant paths on the apex host", async () => {
  const request = new NextRequest("http://localhost:3000/tenant/acme/admin")
  const response = await proxy(request)
  assert.equal(response.status, 404)
  assert.ok(response.headers.get("content-security-policy"))
})

test("proxy blocks Better Auth organization routes that bypass app guards", async () => {
  for (const path of [
    "/api/auth/organization/leave",
    "/api/auth/organization/remove-member",
    "/api/auth/organization/update-member-role",
  ]) {
    const request = new NextRequest("http://acme.localhost:3000" + path, {
      method: "POST",
    })
    const response = await proxy(request)
    assert.equal(response.status, 404, path + " should be blocked")
  }
})