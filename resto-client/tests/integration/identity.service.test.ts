import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import type { ApiContext } from "@/lib/platform/auth"
import { isAppError } from "@/lib/platform/errors"

import { resetDatabase, prisma } from "../helpers/db"
import { addMember, createSignedInTenant, createTenant, createUser } from "../helpers/factories"
import {
  getSettings,
  listWorkspaceMembers,
  setMemberRoles,
  updateWorkspaceSettings,
} from "../../modules/identity"

function contextFor(input: {
  organizationId: string
  slug: string
  userId: string
  memberId: string
  roles: Array<"Admin" | "Manager" | "Waiter" | "Kitchen">
}): ApiContext {
  return {
    tenant: {
      id: input.organizationId,
      slug: input.slug,
      name: "Acme Bistro",
      status: "active",
      primaryColor: null,
      subscription: null,
    },
    user: { id: input.userId, email: "owner@test.local", name: "Owner" },
    member: { id: input.memberId, role: "owner", roles: input.roles },
  }
}

beforeEach(async () => {
  await resetDatabase()
})

test("updateWorkspaceSettings persists and audits the change", async () => {
  const tenant = await createSignedInTenant()
  const member = await prisma.member.findFirstOrThrow({
    where: { organizationId: tenant.organizationId, userId: tenant.userId },
    select: { id: true },
  })
  const ctx = contextFor({
    organizationId: tenant.organizationId,
    slug: tenant.slug,
    userId: tenant.userId,
    memberId: member.id,
    roles: ["Admin"],
  })

  const before = await getSettings(ctx)
  assert.equal(before.name, "Acme Bistro")

  const after = await updateWorkspaceSettings(
    ctx,
    { name: "Acme Trattoria", timezone: "Asia/Dhaka", defaultCurrency: "BDT" },
    "req_test_1",
  )
  assert.equal(after.name, "Acme Trattoria")
  assert.equal(after.defaultCurrency, "BDT")

  const audit = await prisma.auditLog.findFirst({
    where: { organizationId: tenant.organizationId, action: "workspace.settings.updated" },
  })
  assert.ok(audit)
  assert.equal(audit.requestId, "req_test_1")
  assert.equal(JSON.stringify(audit.beforeJson), JSON.stringify(before.name ? { name: before.name, timezone: before.timezone, defaultCurrency: before.defaultCurrency } : null))
})

test("setMemberRoles updates roles and blocks removing the last admin", async () => {
  const tenant = await createSignedInTenant()
  const admin = await prisma.member.findFirstOrThrow({
    where: { organizationId: tenant.organizationId, userId: tenant.userId },
    select: { id: true },
  })
  const staffUser = await createUser({ email: "staff@test.local" })
  const staff = await addMember(tenant.organizationId, staffUser.id, ["Waiter"])

  const ctx = contextFor({
    organizationId: tenant.organizationId,
    slug: tenant.slug,
    userId: tenant.userId,
    memberId: admin.id,
    roles: ["Admin"],
  })

  const updated = await setMemberRoles(ctx, staff.id, ["Waiter", "Kitchen"], "req_2")
  assert.deepEqual(updated.roles, ["Waiter", "Kitchen"])

  await assert.rejects(
    () => setMemberRoles(ctx, admin.id, ["Manager"], "req_3"),
    (error: unknown) =>
      isAppError(error) &&
      error.code === "STATE_CONFLICT" &&
      error.message.includes("last remaining admin"),
  )

  const members = await listWorkspaceMembers(ctx)
  assert.equal(members.length, 2)
})

test("setMemberRoles rejects a member from another tenant", async () => {
  const a = await createSignedInTenant({ slug: "tenant-a" })
  const b = await createTenant({ slug: "tenant-b" })
  const outsider = await addMember(b.organizationId, b.ownerId, ["Admin"])

  const member = await prisma.member.findFirstOrThrow({
    where: { organizationId: a.organizationId, userId: a.userId },
    select: { id: true },
  })
  const ctx = contextFor({
    organizationId: a.organizationId,
    slug: a.slug,
    userId: a.userId,
    memberId: member.id,
    roles: ["Admin"],
  })

  await assert.rejects(
    () => setMemberRoles(ctx, outsider.id, ["Waiter"], "req_4"),
    (error: unknown) => isAppError(error) && error.code === "NOT_FOUND",
  )
})
