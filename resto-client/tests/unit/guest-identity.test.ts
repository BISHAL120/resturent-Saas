import assert from "node:assert/strict"
import { test } from "node:test"

import {
  ensureVisitorId,
  isVisitorId,
  readVisitorId,
  resetVisitorId,
  visitorStorageKey,
  type VisitorStorage,
} from "../../lib/guest-identity"

const ID_A = "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10"
const ID_B = "1b4e28ba-2fa1-4d3b-883f-0016d3cca427"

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
  } satisfies VisitorStorage
}

const brokenStorage = {
  getItem: () => {
    throw new Error("storage disabled")
  },
  setItem: () => {
    throw new Error("storage disabled")
  },
  removeItem: () => {
    throw new Error("storage disabled")
  },
} satisfies VisitorStorage

test("storage keys are namespaced per tenant slug", () => {
  assert.equal(visitorStorageKey(" Demo "), "rmp-guest-visitor-v1:demo")
  assert.notEqual(visitorStorageKey("a"), visitorStorageKey("b"))
})

test("first visit persists a UUID that survives a reload", () => {
  const storage = memoryStorage()
  const first = ensureVisitorId("persist-tenant", storage, () => ID_A)

  assert.equal(first, ID_A)
  assert.equal(readVisitorId("persist-tenant", storage), ID_A)

  const reloaded = ensureVisitorId("persist-tenant", storage, () => ID_B)
  assert.equal(reloaded, ID_A)
})

test("malformed stored values are ignored and replaced", () => {
  const storage = memoryStorage({
    [visitorStorageKey("bad-tenant")]: "not-a-uuid",
  })

  assert.equal(readVisitorId("bad-tenant", storage), null)
  assert.equal(ensureVisitorId("bad-tenant", storage, () => ID_B), ID_B)
  assert.equal(readVisitorId("bad-tenant", storage), ID_B)
})

test("ordering keeps working with an ephemeral ID when storage throws", () => {
  const first = ensureVisitorId("ephemeral-tenant", brokenStorage, () => ID_A)
  const second = ensureVisitorId("ephemeral-tenant", brokenStorage, () => ID_B)

  assert.equal(first, ID_A)
  assert.equal(second, ID_A)
  assert.equal(readVisitorId("ephemeral-tenant", brokenStorage), ID_A)
})

test("resetting clears the stored ID and generates a fresh one", () => {
  const storage = memoryStorage()
  assert.equal(ensureVisitorId("reset-tenant", storage, () => ID_A), ID_A)

  const next = resetVisitorId("reset-tenant", storage, () => ID_B)
  assert.equal(next, ID_B)
  assert.equal(readVisitorId("reset-tenant", storage), ID_B)
})

test("the default generator produces a valid UUID", () => {
  const id = ensureVisitorId("default-generator-tenant", null)
  assert.ok(isVisitorId(id))
  assert.equal(isVisitorId("demo-visitor-ayesha"), false)
})
