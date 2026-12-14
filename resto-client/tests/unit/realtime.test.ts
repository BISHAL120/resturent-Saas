import assert from "node:assert/strict"
import { test } from "node:test"

import {
  REALTIME_EVENT_TYPES,
  REALTIME_WS_PATH,
  backoffDelay,
  deriveWsUrl,
  parseEnvelope,
  queryPrefixesForEvent,
  resyncPrefixes,
  scopeOfPrefix,
  type QueryKeyPrefix,
} from "../../lib/realtime/client"
import { pollingInterval } from "../../lib/realtime/store"

const VALID_ENVELOPE = {
  id: "evt_1",
  type: "order.status_changed",
  organizationId: "org_1",
  branchId: "br_1",
  entity: { kind: "order", id: "ord_1" },
  payload: { orderId: "ord_1", status: "accepted" },
  timestamp: "2026-01-01T12:00:00.000Z",
} as const

function key(prefix: QueryKeyPrefix): string {
  return JSON.stringify(prefix)
}

test("backoffDelay uses a 1s base, 30s cap and jitter", () => {
  assert.equal(backoffDelay(0, { random: () => 0 }), 500)
  assert.equal(backoffDelay(0, { random: () => 1 }), 1_000)
  assert.equal(backoffDelay(1, { random: () => 0 }), 1_000)
  assert.equal(backoffDelay(1, { random: () => 1 }), 2_000)
  assert.equal(backoffDelay(5, { random: () => 1 }), 30_000)
  assert.equal(backoffDelay(50, { random: () => 1 }), 30_000)
  assert.equal(backoffDelay(50, { random: () => 0 }), 15_000)
  assert.equal(backoffDelay(-5, { random: () => 1 }), 1_000)
})

test("backoffDelay stays inside the jitter bounds for every attempt", () => {
  for (let attempt = 0; attempt <= 12; attempt += 1) {
    const ceiling = Math.min(30_000, 1_000 * 2 ** attempt)
    const floor = Math.round(ceiling * 0.5)
    for (const random of [0, 0.1, 0.25, 0.5, 0.75, 0.99, 1]) {
      const delay = backoffDelay(attempt, { random: () => random })
      assert.ok(
        delay >= floor,
        `attempt ${attempt} random ${random}: ${delay} < ${floor}`,
      )
      assert.ok(
        delay <= ceiling,
        `attempt ${attempt} random ${random}: ${delay} > ${ceiling}`,
      )
    }
  }
})

test("deriveWsUrl targets the API on :4000 for localhost hosts", () => {
  assert.equal(
    deriveWsUrl({
      hostname: "demo.localhost",
      wsPath: REALTIME_WS_PATH,
    }),
    "ws://demo.localhost:4000/api/v1/realtime/ws",
  )
  assert.equal(
    deriveWsUrl({ hostname: "localhost", wsPath: REALTIME_WS_PATH }),
    "ws://localhost:4000/api/v1/realtime/ws",
  )
  assert.equal(
    deriveWsUrl({ hostname: "api.localhost", wsPath: "api/v1/realtime/ws" }),
    "ws://api.localhost:4000/api/v1/realtime/ws",
  )
})

test("deriveWsUrl uses wss on production hosts", () => {
  assert.equal(
    deriveWsUrl({
      hostname: "acme.example.com",
      wsPath: "/api/v1/realtime/ws",
    }),
    "wss://acme.example.com/api/v1/realtime/ws",
  )
})

test("deriveWsUrl honours NEXT_PUBLIC_REALTIME_WS_URL", () => {
  assert.equal(
    deriveWsUrl({
      hostname: "demo.localhost",
      wsPath: "/api/v1/realtime/ws",
      envBase: "ws://localhost:4000/",
    }),
    "ws://localhost:4000/api/v1/realtime/ws",
  )
  assert.equal(
    deriveWsUrl({
      hostname: "acme.example.com",
      wsPath: "api/v1/realtime/ws",
      envBase: "wss://rt.example.com/",
    }),
    "wss://rt.example.com/api/v1/realtime/ws",
  )
  assert.equal(
    deriveWsUrl({
      hostname: "acme.example.com",
      wsPath: "",
      envBase: "   ",
    }),
    "wss://acme.example.com/api/v1/realtime/ws",
  )
})

test("parseEnvelope accepts object and JSON string envelopes", () => {
  assert.deepEqual(parseEnvelope(VALID_ENVELOPE), { ...VALID_ENVELOPE })
  assert.deepEqual(parseEnvelope(JSON.stringify(VALID_ENVELOPE)), {
    ...VALID_ENVELOPE,
  })
})

test("parseEnvelope rejects junk", () => {
  assert.equal(parseEnvelope("not json"), null)
  assert.equal(parseEnvelope("null"), null)
  assert.equal(parseEnvelope("[]"), null)
  assert.equal(parseEnvelope(42), null)
  assert.equal(parseEnvelope(null), null)
  assert.equal(parseEnvelope({ ...VALID_ENVELOPE, id: 42 }), null)
  assert.equal(parseEnvelope({ ...VALID_ENVELOPE, id: "" }), null)
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, type: "order.exploded" }),
    null,
  )
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, organizationId: "" }),
    null,
  )
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, branchId: 7 }),
    null,
  )
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, entity: { kind: "ghost", id: "x" } }),
    null,
  )
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, entity: { kind: "order" } }),
    null,
  )
  assert.equal(parseEnvelope({ ...VALID_ENVELOPE, payload: [] }), null)
  assert.equal(
    parseEnvelope({ ...VALID_ENVELOPE, timestamp: "not-a-date" }),
    null,
  )
})

test("parseEnvelope ignores transport-only messages", () => {
  assert.equal(
    parseEnvelope({
      type: "realtime.connected",
      scope: "staff",
      timestamp: "2026-01-01T12:00:00.000Z",
    }),
    null,
  )
  assert.equal(
    parseEnvelope({ type: "pong", timestamp: "2026-01-01T12:00:00.000Z" }),
    null,
  )
})

test("event mapping covers every published event type", () => {
  for (const type of REALTIME_EVENT_TYPES) {
    assert.ok(
      queryPrefixesForEvent(type).length > 0,
      "missing query prefix mapping for " + type,
    )
  }
})

test("order events invalidate every live staff and guest query root", () => {
  const order = queryPrefixesForEvent("order.created")
  const expected: QueryKeyPrefix[] = [
    ["admin", "orders"],
    ["admin", "kds"],
    ["kitchen", "tickets"],
    ["manager", "orders"],
    ["manager", "order"],
    ["manager", "floor"],
    ["manager", "payments"],
    ["waiter", "floor"],
    ["waiter", "table"],
    ["waiter", "session-orders"],
    ["waiter", "payments"],
    ["guest", "order"],
    ["guest", "history"],
  ]
  for (const prefix of expected) {
    assert.ok(
      order.some((candidate) => key(candidate) === key(prefix)),
      "order.created is missing " + key(prefix),
    )
  }
  assert.deepEqual(queryPrefixesForEvent("order.status_changed"), order)
  assert.deepEqual(queryPrefixesForEvent("order.payment_status_changed"), order)
})

test("reservation, service request and notification mappings match query keys", () => {
  assert.deepEqual(queryPrefixesForEvent("reservation.created"), [
    ["admin", "reservations"],
    ["admin", "tables"],
    ["guest", "reservations"],
  ])
  assert.deepEqual(queryPrefixesForEvent("reservation.status_changed"), [
    ["admin", "reservations"],
    ["admin", "tables"],
    ["guest", "reservations"],
  ])
  assert.deepEqual(queryPrefixesForEvent("service_request.created"), [
    ["admin", "service-requests"],
    ["manager", "service-requests"],
    ["waiter", "service-requests"],
  ])
  assert.deepEqual(queryPrefixesForEvent("service_request.status_changed"), [
    ["admin", "service-requests"],
    ["manager", "service-requests"],
    ["waiter", "service-requests"],
  ])
  assert.deepEqual(queryPrefixesForEvent("notification.created"), [
    ["staff", "notifications"],
  ])
  assert.deepEqual(queryPrefixesForEvent("inventory.low_stock"), [
    ["admin", "inventory"],
  ])
})

test("event mapping filters prefixes by connection scope", () => {
  assert.deepEqual(queryPrefixesForEvent("order.status_changed", "guest"), [
    ["guest", "order"],
    ["guest", "history"],
  ])
  assert.deepEqual(
    queryPrefixesForEvent("reservation.status_changed", "guest"),
    [["guest", "reservations"]],
  )
  assert.deepEqual(queryPrefixesForEvent("notification.created", "guest"), [])
  for (const prefix of queryPrefixesForEvent("order.status_changed", "staff")) {
    assert.equal(scopeOfPrefix(prefix), "staff")
  }
})

test("resync prefixes cover every scope-relevant mapping", () => {
  const staff = resyncPrefixes("staff")
  for (const prefix of [
    ["admin", "orders"],
    ["admin", "kds"],
    ["admin", "reservations"],
    ["admin", "tables"],
    ["admin", "service-requests"],
    ["kitchen", "tickets"],
    ["manager", "orders"],
    ["manager", "order"],
    ["manager", "floor"],
    ["manager", "payments"],
    ["manager", "service-requests"],
    ["waiter", "floor"],
    ["waiter", "table"],
    ["waiter", "session-orders"],
    ["waiter", "payments"],
    ["waiter", "service-requests"],
    ["staff", "notifications"],
  ]) {
    assert.ok(
      staff.some((candidate) => key(candidate) === key(prefix)),
      "staff resync is missing " + key(prefix),
    )
  }
  assert.ok(staff.every((prefix) => scopeOfPrefix(prefix) === "staff"))

  const guest = resyncPrefixes("guest")
  assert.deepEqual(
    guest.map(key).sort(),
    [
      ["guest", "history"],
      ["guest", "order"],
      ["guest", "reservations"],
    ]
      .map((prefix) => key(prefix as QueryKeyPrefix))
      .sort(),
  )
})

test("pollingInterval turns polling off only while connected", () => {
  assert.equal(pollingInterval(true, 15_000), false)
  assert.equal(pollingInterval(false, 15_000), 15_000)
})
