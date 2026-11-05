import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { registerWorkspaceStaffAction } from "../../app/tenant/[slug]/signup/actions"

import { resetDatabase, prisma } from "../helpers/db"
import { createTenant } from "../helpers/factories"

beforeEach(async () => {
  await resetDatabase()
})

test("tenant staff signup creates an inactive member pending admin approval", async () => {
  const tenant = await createTenant()
  const email = "pending-" + Date.now() + "@test.local"

  await registerWorkspaceStaffAction({
    slug: tenant.slug,
    name: "Pending Waiter",
    email,
    password: "password-123",
    initialRole: "Waiter",
  })

  const member = await prisma.member.findFirstOrThrow({
    where: { organizationId: tenant.organizationId },
    include: { user: true },
  })
  assert.equal(member.user.email, email)
  assert.equal(member.isActive, false)
  assert.deepEqual(member.roles, ["Waiter"])
})
