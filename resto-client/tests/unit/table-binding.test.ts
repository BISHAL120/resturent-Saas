import assert from "node:assert/strict"
import { test } from "node:test"

import {
  clearTableBinding,
  qrErrorCopy,
  readTableBinding,
  saveTableBinding,
  tableBindingKey,
  type BindingStorage,
} from "../../lib/table-binding"

function memoryStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
    removeItem: (key: string) => {
      data.delete(key)
    },
  } satisfies BindingStorage
}

test("binding keys are namespaced per tenant slug", () => {
  assert.equal(tableBindingKey(" Demo "), "rmp-guest-table-v2:demo")
  assert.notEqual(tableBindingKey("a"), tableBindingKey("b"))
})

test("a scanned table binding round-trips with its token and label", () => {
  const storage = memoryStorage()
  saveTableBinding(
    "demo",
    { tableId: "tbl_1", label: "T1", token: "header.signature" },
    storage,
  )

  assert.deepEqual(readTableBinding("demo", storage), {
    tableId: "tbl_1",
    label: "T1",
    token: "header.signature",
  })
})

test("legacy manual selection stores a binding without a token", () => {
  const storage = memoryStorage()
  saveTableBinding(
    "demo",
    { tableId: "tbl_2", label: null, token: null },
    storage,
  )

  assert.deepEqual(readTableBinding("demo", storage), {
    tableId: "tbl_2",
    label: null,
    token: null,
  })
})

test("bindings never leak between tenants", () => {
  const storage = memoryStorage()
  saveTableBinding(
    "alpha",
    { tableId: "tbl_a", label: "A1", token: "a.sig" },
    storage,
  )
  saveTableBinding(
    "beta",
    { tableId: "tbl_b", label: "B1", token: "b.sig" },
    storage,
  )

  assert.equal(readTableBinding("alpha", storage)?.tableId, "tbl_a")
  assert.equal(readTableBinding("beta", storage)?.tableId, "tbl_b")
  assert.equal(readTableBinding("gamma", storage), null)
})

test("malformed bindings are ignored rather than trusted", () => {
  const storage = memoryStorage({
    [tableBindingKey("bad")]: JSON.stringify({ label: "T1" }),
    [tableBindingKey("bad-token")]: JSON.stringify({
      tableId: "tbl",
      label: 4,
      token: null,
    }),
  })

  assert.equal(readTableBinding("bad", storage), null)
  assert.equal(readTableBinding("bad-token", storage), null)
})

test("invalid token errors map to distinct guest-friendly copy", () => {
  const gone = qrErrorCopy("GONE")
  const missing = qrErrorCopy("NOT_FOUND")
  assert.match(gone.title, /expired/i)
  assert.match(gone.message, /new code/i)
  assert.match(missing.title, /find this table/i)
  assert.notEqual(gone.title, missing.title)
  assert.match(qrErrorCopy("RATE_LIMITED").title, /too many scans/i)
  assert.match(qrErrorCopy("SOMETHING_ELSE").title, /could not open/i)
})

test("clearing removes only the current tenant's binding", () => {
  const storage = memoryStorage()
  saveTableBinding(
    "one",
    { tableId: "tbl_1", label: "T1", token: "x.y" },
    storage,
  )
  saveTableBinding(
    "two",
    { tableId: "tbl_2", label: "T2", token: "x.y" },
    storage,
  )

  clearTableBinding("one", storage)
  assert.equal(readTableBinding("one", storage), null)
  assert.equal(readTableBinding("two", storage)?.tableId, "tbl_2")
})
