#!/usr/bin/env node
// Smoke test: identity & entry flow
const base = process.argv[2] ?? "http://localhost:3500"

async function call(method, path, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  return { status: res.status, json }
}

function out(label, r) {
  const ok = r.status >= 200 && r.status < 300
  console.log(`${ok ? "✓" : "✗"} [${r.status}] ${label}`)
  if (!ok) console.log(JSON.stringify(r.json, null, 2))
  return r
}

async function main() {
  console.log(`\n→ Identity smoke on ${base}\n`)

  // Find first branch
  const orgs = await call("GET", "/api/organizations")
  const orgId = orgs.json.data.items[0].id
  const branches = await call("GET", `/api/organizations/${orgId}/branches`)
  const branchId = branches.json.data.items[0].id
  console.log(`Using branch: ${branchId}`)

  // 1. Create visitor
  const anonId = "anon-" + Date.now()
  const v = await call("POST", "/api/visitors", { anonymousId: anonId })
  out("POST /api/visitors", v)
  const visitorId = v.json.data.id

  // Idempotency: same anonId returns same visitor
  const v2 = await call("POST", "/api/visitors", { anonymousId: anonId })
  out("POST /api/visitors (idempotent)", v2)
  if (v2.json.data.id !== visitorId) console.log("✗ Idempotency broken!")

  // 2. Create entry point
  const ep = await call("POST", `/api/branches/${branchId}/entry-points`, {
    type: "qr",
    label: "Table 12 QR",
  })
  out("POST /api/branches/{id}/entry-points", ep)
  const epId = ep.json.data.id
  const epToken = ep.json.data.publicToken

  // 3. Resolve entry point
  const r = await call("POST", "/api/entry-points/resolve", { publicToken: epToken })
  out("POST /api/entry-points/resolve", r)

  // 4. Create visit
  const visit = await call("POST", "/api/visits", {
    visitorId,
    branchId,
    entryPointId: epId,
    channel: "qr",
  })
  out("POST /api/visits", visit)
  const visitId = visit.json.data.id

  // 5. Find a table in branch
  const tables = await call("GET", `/api/branches/${branchId}/tables`)
  const tableId = tables.json.data.items[0].id

  // 6. Open table session
  const sess = await call("POST", `/api/tables/${tableId}/sessions`, {
    branchId,
    guestCount: 2,
    openedByType: "system",
  })
  out("POST /api/tables/{id}/sessions", sess)
  const sessionId = sess.json.data.id

  // 7. Try to open another (should 409)
  const dup = await call("POST", `/api/tables/${tableId}/sessions`, { branchId })
  out("POST duplicate session (expect 409)", dup)

  // 8. Patch visit with session id
  out("PATCH /api/visits/{id}", await call("PATCH", `/api/visits/${visitId}`, { tableSessionId: sessionId }))

  // 9. Close session
  out("PATCH /api/table-sessions/{id} (close)", await call("PATCH", `/api/table-sessions/${sessionId}`, { close: { reason: "Guest left" } }))

  console.log("\n✓ Identity smoke complete\n")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
