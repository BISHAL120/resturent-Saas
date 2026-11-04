import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as getSettingsRoute, PATCH as updateSettingsRoute } from "../../app/api/v1/admin/settings/route"
import { GET as listMembersRoute } from "../../app/api/v1/admin/members/route"
import { PATCH as updateMemberRoute } from "../../app/api/v1/admin/members/[memberId]/route"

import { resetDatabase, prisma } from "../helpers/db"
import {
  addMember,
  createSignedInTenant,
  createTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

function urlFor(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

beforeEach(async () => {
  await resetDatabase()
})

test("GET /api/v1/admin/settings returns the workspace settings", async () => {
  const tenant = await createSignedInTenant()
  const response = await getSettingsRoute(
    apiRequest({
      url: urlFor(tenant.slug, "/api/v1/admin/settings"),
      cookie: tenant.cookie,
    }),
  )
  expectStatus(response, 200)
  const body = await jsonOf(response)
  const data = body["data"] as Record<string, unknown>
  assert.equal(data["name"], "Acme Bistro")
  assert.equal(data["defaultCurrency"], "USD")
  assert.ok(response.headers.get("x-request-id"))
})

test("GET settings requires a session", async () => {
  const tenant = await createSignedInTenant()
  const response = await getSettingsRoute(
    apiRequest({ url: urlFor(tenant.slug, "/api/v1/admin/settings") }),
  )
  expectStatus(response, 401)
  const error = await errorOf(response)
  assert.equal(error.code, "UNAUTHENTICATED")
})

test("GET settings rejects a non-admin role", async () => {
  const tenant = await createSignedInTenant({ roles: ["Waiter"] })
  const response = await getSettingsRoute(
    apiRequest({ url: urlFor(tenant.slug, "/api/v1/admin/settings"), cookie: tenant.cookie }),
  )
  expectStatus(response, 403)
  const error = await errorOf(response)
  assert.equal(error.code, "FORBIDDEN")
})

test("GET settings rejects an unknown tenant host", async () => {
  const tenant = await createSignedInTenant()
  const response = await getSettingsRoute(
    apiRequest({
      url: urlFor("does-not-exist", "/api/v1/admin/settings"),
      cookie: tenant.cookie,
    }),
  )
  expectStatus(response, 404)
  const error = await errorOf(response)
  assert.equal(error.code, "TENANT_NOT_FOUND")
})

test("PATCH settings validates the body and updates the workspace", async () => {
  const tenant = await createSignedInTenant()

  const invalid = await updateSettingsRoute(
    apiRequest({
      url: urlFor(tenant.slug, "/api/v1/admin/settings"),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { name: "", timezone: "UTC", defaultCurrency: "USD" },
    }),
  )
  expectStatus(invalid, 400)
  const validation = await errorOf(invalid)
  assert.equal(validation.code, "VALIDATION_ERROR")

  const response = await updateSettingsRoute(
    apiRequest({
      url: urlFor(tenant.slug, "/api/v1/admin/settings"),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { name: "Updated Bistro", timezone: "Asia/Dhaka", defaultCurrency: "BDT" },
    }),
  )
  expectStatus(response, 200)
  const body = await jsonOf(response)
  const data = body["data"] as Record<string, unknown>
  assert.equal(data["name"], "Updated Bistro")

  const stored = await prisma.organization.findUniqueOrThrow({
    where: { id: tenant.organizationId },
    select: { name: true },
  })
  assert.equal(stored.name, "Updated Bistro")
})

test("PATCH settings rejects a cross-origin request", async () => {
  const tenant = await createSignedInTenant()
  const request = apiRequest({
    url: urlFor(tenant.slug, "/api/v1/admin/settings"),
    method: "PATCH",
    cookie: tenant.cookie,
    body: { name: "X", timezone: "UTC", defaultCurrency: "USD" },
    origin: "https://evil.example",
  })
  const response = await updateSettingsRoute(request)
  expectStatus(response, 403)
  const error = await errorOf(response)
  assert.equal(error.code, "FORBIDDEN")
})

test("GET /api/v1/admin/members lists members with roles", async () => {
  const tenant = await createSignedInTenant()
  const staff = await createUser({ email: "waiter@test.local" })
  await addMember(tenant.organizationId, staff.id, ["Waiter"])

  const response = await listMembersRoute(
    apiRequest({ url: urlFor(tenant.slug, "/api/v1/admin/members"), cookie: tenant.cookie }),
  )
  expectStatus(response, 200)
  const body = await jsonOf(response)
  const members = body["data"] as Array<Record<string, unknown>>
  assert.equal(members.length, 2)
  assert.ok(members.some((m) => m["email"] === "waiter@test.local"))
})

test("PATCH member roles enforces tenant scope and last-admin protection", async () => {
  const tenant = await createSignedInTenant()
  const other = await createTenant({ slug: "other-tenant" })
  const outsider = await addMember(other.organizationId, other.ownerId, ["Admin"])

  const ownMember = await prisma.member.findFirstOrThrow({
    where: { organizationId: tenant.organizationId, userId: tenant.userId },
    select: { id: true },
  })

  const foreign = await updateMemberRoute(
    apiRequest({
      url: urlFor(tenant.slug, "/api/v1/admin/members/" + outsider.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { roles: ["Waiter"] },
    }),
    { params: Promise.resolve({ memberId: outsider.id }) },
  )
  expectStatus(foreign, 404)

  const lastAdmin = await updateMemberRoute(
    apiRequest({
      url: urlFor(tenant.slug, "/api/v1/admin/members/" + ownMember.id),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { roles: ["Manager"] },
    }),
    { params: Promise.resolve({ memberId: ownMember.id }) },
  )
  expectStatus(lastAdmin, 409)
  const error = await errorOf(lastAdmin)
  assert.equal(error.code, "STATE_CONFLICT")
})

test("a deactivated member loses API access immediately", async () => {
  const tenant = await createSignedInTenant()
  await prisma.member.updateMany({
    where: { organizationId: tenant.organizationId, userId: tenant.userId },
    data: { isActive: false },
  })
  const response = await getSettingsRoute(
    apiRequest({ url: urlFor(tenant.slug, "/api/v1/admin/settings"), cookie: tenant.cookie }),
  )
  expectStatus(response, 403)
  const error = await errorOf(response)
  assert.equal(error.code, "FORBIDDEN")
})

test("sessions from another user are rejected", async () => {
  const tenant = await createSignedInTenant()
  const stranger = await createUser({ email: "stranger@test.local" })
  const cookie = await signInCookie(stranger.id)
  const response = await getSettingsRoute(
    apiRequest({ url: urlFor(tenant.slug, "/api/v1/admin/settings"), cookie }),
  )
  expectStatus(response, 403)
})
