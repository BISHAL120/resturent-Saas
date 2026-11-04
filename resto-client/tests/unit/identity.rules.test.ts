import assert from "node:assert/strict"
import { test } from "node:test"

import {
  isRemovingAdmin,
  nextAuthRole,
} from "../../modules/identity/identity.rules"

test("isRemovingAdmin detects the last-admin removal", () => {
  assert.equal(isRemovingAdmin(["Admin"], ["Manager"]), true)
  assert.equal(isRemovingAdmin(["Admin", "Manager"], ["Manager"]), true)
  assert.equal(isRemovingAdmin(["Admin"], ["Admin", "Waiter"]), false)
  assert.equal(isRemovingAdmin(["Manager"], ["Waiter"]), false)
  assert.equal(isRemovingAdmin([], ["Admin"]), false)
})

test("nextAuthRole keeps ownership and mirrors admin/member", () => {
  assert.equal(nextAuthRole("owner", ["Manager"]), "owner")
  assert.equal(nextAuthRole("member", ["Admin"]), "admin")
  assert.equal(nextAuthRole("admin", ["Manager"]), "member")
  assert.equal(nextAuthRole("member", ["Waiter", "Kitchen"]), "member")
})
