import assert from "node:assert/strict"
import { test } from "node:test"

import {
  canAcknowledge,
  canResolve,
  isActive,
} from "../../modules/service/service.rules"

test("service request transitions are forward-only", () => {
  assert.equal(canAcknowledge("open"), true)
  assert.equal(canAcknowledge("acknowledged"), false)
  assert.equal(canAcknowledge("resolved"), false)
  assert.equal(canResolve("open"), true)
  assert.equal(canResolve("acknowledged"), true)
  assert.equal(canResolve("resolved"), false)
  assert.equal(isActive("open"), true)
  assert.equal(isActive("resolved"), false)
})
