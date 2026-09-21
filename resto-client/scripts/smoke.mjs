#!/usr/bin/env node
// Quick smoke test for the backend. Usage: node scripts/smoke.mjs [base]
const base = process.argv[2] ?? "http://localhost:3500"

async function call(method, path, body, headers = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  return { status: res.status, json }
}

function out(label, result) {
  const ok = result.status >= 200 && result.status < 300
  console.log(`${ok ? "✓" : "✗"} [${result.status}] ${label}`)
  if (!ok || process.env.VERBOSE) console.log(JSON.stringify(result.json, null, 2))
  return result
}

async function main() {
  console.log(`\n→ Smoke testing ${base}\n`)

  // 1. Health
  const h = await call("GET", "/api/health")
  out("GET /api/health", h)

  // 2. Create org
  const orgRes = await call("POST", "/api/organizations", {
    name: "Smoke Test " + Date.now(),
    slug: "smoke-" + Date.now(),
    timezone: "UTC",
    defaultCurrency: "USD",
  })
  out("POST /api/organizations", orgRes)
  const orgId = orgRes.json?.data?.id
  if (!orgId) return console.log("STOP — no orgId")

  // 3. List orgs
  out("GET /api/organizations", await call("GET", "/api/organizations"))

  // 4. Get one org
  out("GET /api/organizations/{id}", await call("GET", `/api/organizations/${orgId}`))

  // 5. Create branch
  const br = await call("POST", `/api/organizations/${orgId}/branches`, {
    name: "Test Branch",
    slug: "test-branch",
    taxRateBps: 800,
    serviceChargeBps: 1000,
  })
  out("POST /api/organizations/{id}/branches", br)
  const branchId = br.json?.data?.id
  if (!branchId) return console.log("STOP — no branchId")

  // 6. Get branch
  out("GET /api/branches/{id}", await call("GET", `/api/branches/${branchId}`))

  // 7. Set hours
  const hoursRes = await call("PUT", `/api/branches/${branchId}/hours`, {
    hours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dayOfWeek: d,
      openTime: "11:00",
      closeTime: "23:00",
      isClosed: d === 1, // Monday closed
    })),
  })
  out("PUT /api/branches/{id}/hours", hoursRes)

  // 8. Get hours
  out("GET /api/branches/{id}/hours", await call("GET", `/api/branches/${branchId}/hours`))

  // 9. Create floor
  const fl = await call("POST", `/api/branches/${branchId}/floors`, { name: "Main", position: 0 })
  out("POST /api/branches/{id}/floors", fl)
  const floorId = fl.json?.data?.id

  // 10. Create table
  const tb = await call("POST", `/api/branches/${branchId}/tables`, {
    label: "T-01",
    floorId,
    capacity: 4,
  })
  out("POST /api/branches/{id}/tables", tb)
  const tableId = tb.json?.data?.id

  // 11. List tables
  out("GET /api/branches/{id}/tables", await call("GET", `/api/branches/${branchId}/tables`))

  // 12. Update table status
  out("PATCH /api/tables/{id}", await call("PATCH", `/api/tables/${tableId}`, { tableStatus: "occupied" }))

  console.log("\n✓ Smoke complete\n")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
