import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as billingRoute } from "../../app/api/v1/admin/billing/route"
import {
  GET as operationsRoute,
  PATCH as updateOperationsRoute,
} from "../../app/api/v1/manager/operations/route"
import { GET as activityRoute } from "../../app/api/v1/manager/activity/route"

import { resetDatabase } from "../helpers/db"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

type Tenant = Awaited<ReturnType<typeof createSignedInTenant>>

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

async function staff(tenant: Tenant, role: "Manager" | "Waiter"): Promise<string> {
  const user = await createUser({ email: role + "-ops-" + tenant.slug + "@test.local" })
  await addMember(tenant.organizationId, user.id, [role])
  return signInCookie(user.id)
}

beforeEach(async () => {
  await resetDatabase()
})

test("admins read the subscription through the billing endpoint", async () => {
  const tenant = await createSignedInTenant()
  const manager = await staff(tenant, "Manager")

  const response = await billingRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/billing"), cookie: tenant.cookie }),
  )
  expectStatus(response, 200)
  const billing = (await jsonOf(response)).data as {
    plan: string
    status: string
    periodEnd: string | null
  }
  assert.equal(billing.plan, "Growth")
  assert.equal(billing.status, "active")
  assert.ok(billing.periodEnd)

  const forbidden = await billingRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/billing"), cookie: manager }),
  )
  expectStatus(forbidden, 403)
})

test("managers read and update service controls", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const manager = await staff(tenant, "Manager")
  const waiter = await staff(tenant, "Waiter")

  const before = await operationsRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/manager/operations"), cookie: manager }),
  )
  expectStatus(before, 200)
  assert.equal(
    ((await jsonOf(before)).data as { acceptingOrders: boolean }).acceptingOrders,
    true,
  )

  const updated = await updateOperationsRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/operations"),
      method: "PATCH",
      cookie: manager,
      body: {
        acceptingOrders: false,
        etaOverrideMinutes: 25,
        notice: "Kitchen closes soon",
      },
    }),
  )
  expectStatus(updated, 200)
  const after = (await jsonOf(updated)).data as {
    acceptingOrders: boolean
    etaOverrideMinutes: number
    notice: string
  }
  assert.equal(after.acceptingOrders, false)
  assert.equal(after.etaOverrideMinutes, 25)
  assert.equal(after.notice, "Kitchen closes soon")

  const invalid = await updateOperationsRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/operations"),
      method: "PATCH",
      cookie: manager,
      body: { etaOverrideMinutes: 500 },
    }),
  )
  expectStatus(invalid, 400)
  assert.equal((await errorOf(invalid)).code, "VALIDATION_ERROR")

  const forbidden = await updateOperationsRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/operations"),
      method: "PATCH",
      cookie: waiter,
      body: { acceptingOrders: true },
    }),
  )
  expectStatus(forbidden, 403)
})

test("managers read the audit feed and waiters cannot", async () => {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId)
  const manager = await staff(tenant, "Manager")
  const waiter = await staff(tenant, "Waiter")

  await updateOperationsRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/operations"),
      method: "PATCH",
      cookie: manager,
      body: { notice: "Audit me" },
    }),
  )

  const response = await activityRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/manager/activity?action=branch.updated"),
      cookie: manager,
    }),
  )
  expectStatus(response, 200)
  const page = (await jsonOf(response)).data as {
    items: Array<{ action: string }>
  }
  assert.equal(page.items.length, 1)
  assert.equal(page.items[0]?.action, "branch.updated")

  const forbidden = await activityRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/manager/activity"), cookie: waiter }),
  )
  expectStatus(forbidden, 403)
})
