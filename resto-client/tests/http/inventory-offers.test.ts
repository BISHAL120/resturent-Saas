import assert from "node:assert/strict"
import { beforeEach, test } from "node:test"

import { GET as listIngredientsRoute, POST as createIngredientRoute } from "../../app/api/v1/admin/inventory/ingredients/route"
import { POST as movementRoute } from "../../app/api/v1/admin/inventory/ingredients/[ingredientId]/movements/route"
import { GET as lowStockRoute } from "../../app/api/v1/admin/inventory/low-stock/route"
import { GET as getRecipeRoute, PUT as setRecipeRoute } from "../../app/api/v1/admin/menu/items/[itemId]/recipe/route"
import { GET as listOffersRoute, POST as createOfferRoute } from "../../app/api/v1/admin/offers/route"
import { DELETE as deleteOfferRoute } from "../../app/api/v1/admin/offers/[offerId]/route"
import { GET as storefrontOffersRoute } from "../../app/api/v1/storefront/offers/route"
import { POST as quoteRoute } from "../../app/api/v1/storefront/quote/route"
import { POST as guestOrderRoute } from "../../app/api/v1/storefront/orders/route"
import { POST as createTableRoute } from "../../app/api/v1/admin/tables/route"
import { POST as createCategoryRoute } from "../../app/api/v1/admin/menu/categories/route"
import { POST as createItemRoute } from "../../app/api/v1/admin/menu/items/route"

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

async function setup() {
  const tenant = await createSignedInTenant()
  await createBranch(tenant.organizationId, { taxRateBps: 0, serviceChargeBps: 0 })

  const tableResponse = await createTableRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/tables"),
      method: "POST",
      cookie: tenant.cookie,
      body: { label: "Inv Table", seats: 4 },
    }),
  )
  const tableId = ((await jsonOf(tableResponse)).data as { id: string }).id

  const categoryResponse = await createCategoryRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/categories"),
      method: "POST",
      cookie: tenant.cookie,
      body: { name: "Mains" },
    }),
  )
  const categoryId = ((await jsonOf(categoryResponse)).data as { id: string }).id

  const itemResponse = await createItemRoute(
    apiRequest({
      url: url(tenant.slug, "/api/v1/admin/menu/items"),
      method: "POST",
      cookie: tenant.cookie,
      body: { categoryId, name: "Ribeye", priceMinor: 1000, station: "Grill" },
    }),
  )
  const itemId = ((await jsonOf(itemResponse)).data as { id: string }).id

  return { tenant, tableId, itemId }
}

async function staff(tenant: Tenant, role: "Manager" | "Waiter"): Promise<string> {
  const user = await createUser({ email: role + "-inv-" + tenant.slug + "@test.local" })
  await addMember(tenant.organizationId, user.id, [role])
  return signInCookie(user.id)
}

beforeEach(async () => {
  await resetDatabase()
})

test("inventory ingredients, movements, low stock and recipes", async () => {
  const ctx = await setup()

  const created = await createIngredientRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/inventory/ingredients"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: {
        name: "Beef",
        sku: "BEEF-1",
        unit: "g",
        reorderLevel: 20,
        quantity: 100,
      },
    }),
  )
  expectStatus(created, 201)
  const ingredientId = ((await jsonOf(created)).data as { id: string }).id

  const movement = await movementRoute(
    apiRequest({
      url: url(
        ctx.tenant.slug,
        "/api/v1/admin/inventory/ingredients/" + ingredientId + "/movements",
      ),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { type: "receipt", delta: 50, reason: "Delivery" },
    }),
    { params: Promise.resolve({ ingredientId }) },
  )
  expectStatus(movement, 201)
  assert.equal(
    ((await jsonOf(movement)).data as { ingredient: { quantity: number } }).ingredient
      .quantity,
    150,
  )

  const low = await lowStockRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/inventory/low-stock"), cookie: ctx.tenant.cookie }),
  )
  expectStatus(low, 200)
  assert.equal(((await jsonOf(low)).data as unknown[]).length, 0)

  const recipe = await setRecipeRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/menu/items/" + ctx.itemId + "/recipe"),
      method: "PUT",
      cookie: ctx.tenant.cookie,
      body: { lines: [{ ingredientId, quantity: 20 }] },
    }),
    { params: Promise.resolve({ itemId: ctx.itemId }) },
  )
  expectStatus(recipe, 200)

  const read = await getRecipeRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/menu/items/" + ctx.itemId + "/recipe"),
      cookie: ctx.tenant.cookie,
    }),
    { params: Promise.resolve({ itemId: ctx.itemId }) },
  )
  expectStatus(read, 200)
  assert.equal(((await jsonOf(read)).data as Array<{ quantity: number }>)[0]?.quantity, 20)

  const manager = await staff(ctx.tenant, "Manager")
  const forbidden = await listIngredientsRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/inventory/ingredients"), cookie: manager }),
  )
  expectStatus(forbidden, 403)
})

test("offers CRUD validates values and codes", async () => {
  const ctx = await setup()

  const invalid = await createOfferRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/offers"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { code: "BAD", title: "Bad", type: "percent", value: 150 },
    }),
  )
  expectStatus(invalid, 400)
  assert.equal((await errorOf(invalid)).code, "VALIDATION_ERROR")

  const created = await createOfferRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/offers"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { code: "save10", title: "10% off", type: "percent", value: 10 },
    }),
  )
  expectStatus(created, 201)
  const offer = (await jsonOf(created)).data as { id: string; code: string }
  assert.equal(offer.code, "SAVE10")

  const duplicate = await createOfferRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/offers"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: { code: "SAVE10", title: "Again", type: "percent", value: 5 },
    }),
  )
  expectStatus(duplicate, 409)
  assert.equal((await errorOf(duplicate)).code, "DUPLICATE")

  const list = await listOffersRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/admin/offers"), cookie: ctx.tenant.cookie }),
  )
  expectStatus(list, 200)

  const removed = await deleteOfferRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/offers/" + offer.id),
      method: "DELETE",
      cookie: ctx.tenant.cookie,
    }),
    { params: Promise.resolve({ offerId: offer.id }) },
  )
  expectStatus(removed, 200)
})

test("storefront lists offers, quotes with a code and places a discounted order", async () => {
  const ctx = await setup()

  await createOfferRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/admin/offers"),
      method: "POST",
      cookie: ctx.tenant.cookie,
      body: {
        code: "SAVE10",
        title: "10% off",
        type: "percent",
        value: 10,
        minOrderMinor: 1000,
      },
    }),
  )

  const offers = await storefrontOffersRoute(
    apiRequest({ url: url(ctx.tenant.slug, "/api/v1/storefront/offers") }),
  )
  expectStatus(offers, 200)
  assert.equal(((await jsonOf(offers)).data as unknown[]).length, 1)

  const quoteResponse = await quoteRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/quote"),
      method: "POST",
      body: {
        tableId: ctx.tableId,
        items: [{ menuItemId: ctx.itemId, quantity: 2 }],
        offerCode: "save10",
      },
    }),
  )
  expectStatus(quoteResponse, 200)
  const quoted = (await jsonOf(quoteResponse)).data as {
    subtotalMinor: number
    discountMinor: number
    totalMinor: number
  }
  assert.equal(quoted.subtotalMinor, 2000)
  assert.equal(quoted.discountMinor, 200)
  assert.equal(quoted.totalMinor, 1800)

  const order = await guestOrderRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/orders"),
      method: "POST",
      headers: { "idempotency-key": "offer-http-0001" },
      body: {
        tableId: ctx.tableId,
        items: [{ menuItemId: ctx.itemId, quantity: 2 }],
        offerCode: "SAVE10",
      },
    }),
  )
  expectStatus(order, 201)
  const placed = (await jsonOf(order)).data as {
    order: { discountMinor: number; totalMinor: number }
    trackingToken: string
  }
  assert.equal(placed.order.discountMinor, 200)
  assert.equal(placed.order.totalMinor, 1800)

  const invalid = await quoteRoute(
    apiRequest({
      url: url(ctx.tenant.slug, "/api/v1/storefront/quote"),
      method: "POST",
      body: {
        items: [{ menuItemId: ctx.itemId, quantity: 1 }],
        offerCode: "NOPE",
      },
    }),
  )
  expectStatus(invalid, 400)
})
