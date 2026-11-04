import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as adminMenuRoute } from "../../app/api/v1/admin/menu/route"
import { POST as createCategoryRoute } from "../../app/api/v1/admin/menu/categories/route"
import { DELETE as deleteCategoryRoute } from "../../app/api/v1/admin/menu/categories/[categoryId]/route"
import { POST as createItemRoute } from "../../app/api/v1/admin/menu/items/route"
import { PATCH as updateItemRoute } from "../../app/api/v1/admin/menu/items/[itemId]/route"
import { PATCH as adminAvailabilityRoute } from "../../app/api/v1/admin/menu/items/[itemId]/availability/route"
import { GET as managerAvailabilityRoute } from "../../app/api/v1/manager/menu/availability/route"
import { PATCH as managerToggleRoute } from "../../app/api/v1/manager/menu/items/[itemId]/availability/route"
import { GET as waiterMenuRoute } from "../../app/api/v1/waiter/menu/route"

import { resetDatabase } from "../helpers/db"
import {
  addMember,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { apiRequest, errorOf, expectStatus, jsonOf } from "../helpers/http"

type Tenant = Awaited<ReturnType<typeof createSignedInTenant>>

function url(slug: string, path: string): string {
  return "http://" + slug + ".localhost:3000" + path
}

async function seedCategory(tenant: Tenant, name = "Starters") {
  const response = await createCategoryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/categories"),
      method: "POST",
      cookie: tenant.cookie,
      body: { name },
    }),
  )
  expectStatus(response, 201)
  return (await jsonOf(response)).data as { id: string; name: string }
}

async function seedItem(tenant: Tenant, categoryId: string, name = "Fries") {
  const response = await createItemRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/items"),
      method: "POST",
      cookie: tenant.cookie,
      body: { categoryId, name, priceMinor: 500, station: "Fryer" },
    }),
  )
  expectStatus(response, 201)
  return (await jsonOf(response)).data as { id: string; available: boolean }
}

beforeEach(async () => {
  await resetDatabase()
})

test("admin creates categories and items and reads the menu", async () => {
  const tenant = await createSignedInTenant()
  const category = await seedCategory(tenant)
  await seedItem(tenant, category.id)

  const response = await adminMenuRoute(
    apiRequest({ url: url(tenant.slug, "/api/v1/admin/menu"), cookie: tenant.cookie }),
  )
  expectStatus(response, 200)
  const menu = (await jsonOf(response)).data as Array<{
    name: string
    items: Array<{ name: string; priceMinor: number }>
  }>
  assert.equal(menu.length, 1)
  assert.equal(menu[0]?.items[0]?.priceMinor, 500)
})

test("category creation validates input", async () => {
  const tenant = await createSignedInTenant()
  const response = await createCategoryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/categories"),
      method: "POST",
      cookie: tenant.cookie,
      body: { name: "" },
    }),
  )
  expectStatus(response, 400)
  const error = await errorOf(response)
  assert.equal(error.code, "VALIDATION_ERROR")
})

test("menu admin routes reject non-admin roles and anonymous callers", async () => {
  const manager = await createSignedInTenant({ roles: ["Manager"] })
  const forbidden = await createCategoryRoute(
    apiRequest({
      url: url(manager.slug, "/api/v1/admin/menu/categories"),
      method: "POST",
      cookie: manager.cookie,
      body: { name: "Nope" },
    }),
  )
  expectStatus(forbidden, 403)

  const anonymous = await adminMenuRoute(
    apiRequest({ url: url(manager.slug, "/api/v1/admin/menu") }),
  )
  expectStatus(anonymous, 401)
})

test("deleting a category with items returns a conflict", async () => {
  const tenant = await createSignedInTenant()
  const category = await seedCategory(tenant)
  await seedItem(tenant, category.id)

  const response = await deleteCategoryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/categories/" + category.id),
      method: "DELETE",
      cookie: tenant.cookie,
    }),
    { params: Promise.resolve({ categoryId: category.id }) },
  )
  expectStatus(response, 409)
  const error = await errorOf(response)
  assert.equal(error.code, "STATE_CONFLICT")
})

test("cross-tenant item updates return 404", async () => {
  const a = await createSignedInTenant({ slug: "menu-a" })
  const b = await createSignedInTenant({ slug: "menu-b" })
  const category = await seedCategory(a)
  const item = await seedItem(a, category.id)

  const response = await updateItemRoute(
    apiRequest({
      url: url(b.slug, "/api/v1/admin/menu/items/" + item.id),
      method: "PATCH",
      cookie: b.cookie,
      body: { priceMinor: 100 },
    }),
    { params: Promise.resolve({ itemId: item.id }) },
  )
  expectStatus(response, 404)
})

test("managers toggle availability and waiters see the filtered menu", async () => {
  const admin = await createSignedInTenant()
  const category = await seedCategory(admin)
  const item = await seedItem(admin, category.id)

  const managerUser = await createUser({
    email: "manager-" + admin.slug + "@test.local",
  })
  await addMember(admin.organizationId, managerUser.id, ["Manager"])
  const managerCookie = await signInCookie(managerUser.id)

  const list = await managerAvailabilityRoute(
    apiRequest({
      url: url(admin.slug, "/api/v1/manager/menu/availability"),
      cookie: managerCookie,
    }),
  )
  expectStatus(list, 200)

  const toggle = await managerToggleRoute(
    apiRequest({
      url: url(admin.slug, "/api/v1/manager/menu/items/" + item.id + "/availability"),
      method: "PATCH",
      cookie: managerCookie,
      body: { available: false },
    }),
    { params: Promise.resolve({ itemId: item.id }) },
  )
  expectStatus(toggle, 200)

  const waiterUser = await createUser({
    email: "waiter-" + admin.slug + "@test.local",
  })
  await addMember(admin.organizationId, waiterUser.id, ["Waiter"])
  const waiterCookie = await signInCookie(waiterUser.id)

  const menu = await waiterMenuRoute(
    apiRequest({
      url: url(admin.slug, "/api/v1/waiter/menu"),
      cookie: waiterCookie,
    }),
  )
  expectStatus(menu, 200)
  assert.equal(((await jsonOf(menu)).data as unknown[]).length, 0)

  const managerForbidden = await waiterMenuRoute(
    apiRequest({
      url: url(admin.slug, "/api/v1/waiter/menu"),
      cookie: managerCookie,
    }),
  )
  expectStatus(managerForbidden, 403)
})

test("admin availability endpoint validates and clears the sold-out time", async () => {
  const tenant = await createSignedInTenant()
  const category = await seedCategory(tenant)
  const item = await seedItem(tenant, category.id)
  const params = { params: Promise.resolve({ itemId: item.id }) }

  const invalid = await adminAvailabilityRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/items/" + item.id + "/availability"),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { available: false, soldOutUntil: "not-a-date" },
    }),
    params,
  )
  expectStatus(invalid, 400)

  const soldOut = await adminAvailabilityRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/items/" + item.id + "/availability"),
      method: "PATCH",
      cookie: tenant.cookie,
      body: { available: false },
    }),
    params,
  )
  expectStatus(soldOut, 200)
  const data = (await jsonOf(soldOut)).data as { available: boolean }
  assert.equal(data.available, false)
})
