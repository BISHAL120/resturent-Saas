import assert from "node:assert/strict"
import { test } from "vitest"

import {
  invitationState,
  isRemovingAdmin,
} from "@/modules/identity/identity.rules"

test("isRemovingAdmin detects the last-admin removal", () => {
  assert.equal(isRemovingAdmin(["Admin"], ["Manager"]), true)
  assert.equal(isRemovingAdmin(["Admin", "Manager"], ["Manager"]), true)
  assert.equal(isRemovingAdmin(["Admin"], ["Admin", "Waiter"]), false)
  assert.equal(isRemovingAdmin(["Manager"], ["Waiter"]), false)
  assert.equal(isRemovingAdmin([], ["Admin"]), false)
})

const invitation = {
  status: "pending",
  email: "Sara@Acme.Test",
  roles: ["Manager"],
  expiresAt: new Date("2026-01-08T00:00:00.000Z"),
}

test("invitationState accepts a valid invitation", () => {
  assert.equal(
    invitationState(invitation, "sara@acme.test", new Date("2026-01-02T00:00:00.000Z")),
    "ok",
  )
})

test("invitationState explains why an invitation cannot be accepted", () => {
  const now = new Date("2026-01-02T00:00:00.000Z")
  assert.equal(invitationState({ ...invitation, status: "accepted" }, "sara@acme.test", now), "used")
  assert.equal(invitationState({ ...invitation, expiresAt: new Date("2026-01-01T00:00:00.000Z") }, "sara@acme.test", now), "expired")
  assert.equal(invitationState(invitation, "other@acme.test", now), "wrong_email")
  assert.equal(invitationState({ ...invitation, roles: [] }, "sara@acme.test", now), "no_roles")
})
