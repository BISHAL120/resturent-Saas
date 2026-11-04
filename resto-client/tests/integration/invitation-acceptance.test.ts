import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { auth } from "@/lib/auth"
import { prisma, resetDatabase } from "../helpers/db"
import {
  addMember,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { POST as createInviteRoute } from "../../app/api/v1/admin/invitations/route"
import { PATCH as updateMemberRoute } from "../../app/api/v1/admin/members/[memberId]/route"
import { GET as waiterFloorRoute } from "../../app/api/v1/waiter/floor/route"
import { apiRequest, expectStatus, jsonOf } from "../helpers/http"

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

beforeEach(async () => {
  await resetDatabase()
})

test("invitation acceptance creates an active member that can be granted a role", async () => {
  const tenant = await createSignedInTenant()
  const invited = await createUser({ email: "invitee@acme.test", name: "Invitee" })
  const invitedCookie = await signInCookie(invited.id)

  const created = await createInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: tenant.cookie,
      body: { email: "invitee@acme.test" },
    }),
  )
  expectStatus(created, 201)
  const invitationId = ((await jsonOf(created)).data as { id: string }).id

  const accepted = await auth.api.acceptInvitation({
    body: { invitationId },
    headers: new Headers({ cookie: invitedCookie }),
  })
  assert.ok(accepted, "acceptInvitation should return a result")

  const member = await prisma.member.findFirst({
    where: { organizationId: tenant.organizationId, userId: invited.id },
    select: { id: true, roles: true, isActive: true },
  })
  assert.ok(member, "membership should be created")
  assert.equal(member.isActive, true)
  assert.deepEqual(member.roles, [])

  const promoted = await updateMemberRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/members/" + member.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { roles: ["Waiter"] },
    }),
    { params: Promise.resolve({ memberId: member.id }) },
  )
  expectStatus(promoted, 200)

  const floor = await waiterFloorRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/waiter/floor"),
      cookie: invitedCookie,
    }),
  )
  expectStatus(floor, 200)

  const audits = await prisma.auditLog.count({
    where: { organizationId: tenant.organizationId, action: "member.roles.updated" },
  })
  assert.equal(audits, 1)
})

test("a second acceptance of the same invitation fails", async () => {
  const tenant = await createSignedInTenant()
  const invited = await createUser({ email: "twice@acme.test" })
  const invitedCookie = await signInCookie(invited.id)

  const created = await createInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: tenant.cookie,
      body: { email: "twice@acme.test" },
    }),
  )
  const invitationId = ((await jsonOf(created)).data as { id: string }).id

  await auth.api.acceptInvitation({
    body: { invitationId },
    headers: new Headers({ cookie: invitedCookie }),
  })

  await assert.rejects(
    () =>
      auth.api.acceptInvitation({
        body: { invitationId },
        headers: new Headers({ cookie: invitedCookie }),
      }),
    /invitation/i,
  )

  void addMember
})
