import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as listInvitesRoute, POST as createInviteRoute } from "../../app/api/v1/admin/invitations/route"
import { DELETE as revokeInviteRoute } from "../../app/api/v1/admin/invitations/[invitationId]/route"

import { resetDatabase } from "../helpers/db"
import {
  addMember,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

beforeEach(async () => {
  await resetDatabase()
})

test("admins invite, list and revoke teammates", async () => {
  const tenant = await createSignedInTenant()

  const created = await createInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: tenant.cookie,
      body: { email: "newhire@acme.test" },
    }),
  )
  expectStatus(created, 201)
  const invitation = (await jsonOf(created)).data as { id: string; email: string }
  assert.equal(invitation.email, "newhire@acme.test")

  const duplicate = await createInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: tenant.cookie,
      body: { email: "newhire@acme.test" },
    }),
  )
  expectStatus(duplicate, 409)
  assert.equal((await errorOf(duplicate)).code, "DUPLICATE")

  const list = await listInvitesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/invitations"), cookie: tenant.cookie }),
  )
  expectStatus(list, 200)
  assert.equal(((await jsonOf(list)).data as unknown[]).length, 1)

  const revoked = await revokeInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations/" + invitation.id),
      method: "DELETE",
      cookie: tenant.cookie,
    }),
    { params: Promise.resolve({ invitationId: invitation.id }) },
  )
  expectStatus(revoked, 200)

  const after = await listInvitesRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/invitations"), cookie: tenant.cookie }),
  )
  assert.equal(((await jsonOf(after)).data as unknown[]).length, 0)
})

test("invitations are admin-only and tenant scoped", async () => {
  const a = await createSignedInTenant({ slug: "inv-a" })
  const b = await createSignedInTenant({ slug: "inv-b" })

  const invite = await createInviteRoute(
    apiRequest({
      url: url(a.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: a.cookie,
      body: { email: "scoped@acme.test" },
    }),
  )
  const invitationId = ((await jsonOf(invite)).data as { id: string }).id

  const manager = await createUser({ email: "mgr-inv-a@acme.test" })
  await addMember(a.organizationId, manager.id, ["Manager"])
  const managerCookie = await signInCookie(manager.id)

  const forbidden = await listInvitesRoute(
    apiRequest({ url: url(a.slug, "/api/v1/admin/invitations"), cookie: managerCookie }),
  )
  expectStatus(forbidden, 403)

  const crossTenant = await revokeInviteRoute(
    apiRequest({
      url: url(b.slug, "/api/v1/admin/invitations/" + invitationId),
      method: "DELETE",
      cookie: b.cookie,
    }),
    { params: Promise.resolve({ invitationId }) },
  )
  expectStatus(crossTenant, 404)
})

test("invitations validate the email", async () => {
  const tenant = await createSignedInTenant()
  const response = await createInviteRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/invitations"),
      method: "POST",
      cookie: tenant.cookie,
      body: { email: "not-an-email" },
    }),
  )
  expectStatus(response, 400)
  assert.equal((await errorOf(response)).code, "VALIDATION_ERROR")
})
