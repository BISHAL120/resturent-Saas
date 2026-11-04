import assert from "node:assert/strict"
import { test } from "node:test"

import { canSeat, canTransfer } from "../../modules/floor/floor.rules"

test("canSeat allows only a free table without an open session", () => {
  assert.equal(canSeat({ status: "free" }, false), true)
  assert.equal(canSeat({ status: "free" }, true), false)
  assert.equal(canSeat({ status: "occupied" }, false), false)
  assert.equal(canSeat({ status: "cleaning" }, false), false)
  assert.equal(canSeat({ status: "reserved" }, false), false)
})

test("canTransfer requires a source session and a free target", () => {
  assert.equal(
    canTransfer({ status: "occupied" }, { status: "free" }, true, false),
    true,
  )
  assert.equal(
    canTransfer({ status: "occupied" }, { status: "free" }, false, false),
    false,
  )
  assert.equal(
    canTransfer({ status: "occupied" }, { status: "free" }, true, true),
    false,
  )
  assert.equal(
    canTransfer({ status: "occupied" }, { status: "occupied" }, true, false),
    false,
  )
  assert.equal(
    canTransfer({ status: "free" }, { status: "free" }, true, false),
    false,
  )
})
