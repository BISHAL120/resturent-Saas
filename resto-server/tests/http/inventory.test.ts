import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
})

async function setup(slug = "inventory-tenant") {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId)
  return { tenant, branch }
}

type Fixture = Awaited<ReturnType<typeof setup>>

function header(fixture: Fixture) {
  return {
    Host: tenantHost(fixture.tenant.slug),
    Origin: tenantOrigin(fixture.tenant.slug),
    Cookie: fixture.tenant.cookie,
  }
}

async function addIngredient(fixture: Fixture) {
  const response = await request(app)
    .post("/api/v1/admin/inventory/ingredients")
    .set(header(fixture))
    .send({
      name: "Tomatoes",
      sku: "TOM-1",
      unit: "kg",
      reorderLevel: 5,
      quantity: 10,
    })
  expect(response.status).toBe(201)
  return response.body.data.id as string
}

describe("inventory alerts and waste", () => {
  test("waste movements lower stock and surface low-stock alerts", async () => {
    const fixture = await setup()
    const ingredientId = await addIngredient(fixture)

    const before = await request(app)
      .get("/api/v1/admin/inventory/low-stock")
      .set(header(fixture))
    expect(before.status).toBe(200)
    expect(before.body.data).toHaveLength(0)

    const waste = await request(app)
      .post(`/api/v1/admin/inventory/ingredients/${ingredientId}/movements`)
      .set(header(fixture))
      .send({ type: "waste", delta: -7, reason: "spoiled" })
    expect(waste.status).toBe(201)
    expect(waste.body.data.ingredient.quantity).toBe(3)
    expect(waste.body.data.ingredient.lowStock).toBe(true)

    const low = await request(app)
      .get("/api/v1/admin/inventory/low-stock")
      .set(header(fixture))
    expect(low.status).toBe(200)
    expect(low.body.data).toHaveLength(1)
    expect(low.body.data[0]).toMatchObject({
      id: ingredientId,
      quantity: 3,
      reorderLevel: 5,
      lowStock: true,
    })

    const movements = await request(app)
      .get("/api/v1/admin/inventory/movements?type=waste")
      .set(header(fixture))
    expect(movements.status).toBe(200)
    expect(movements.body.data.items[0]).toMatchObject({
      ingredientId,
      type: "waste",
      delta: -7,
      reason: "spoiled",
    })

    const stored = await prisma.ingredient.findUniqueOrThrow({
      where: { id: ingredientId },
      select: { quantity: true },
    })
    expect(stored.quantity).toBe(3)
  })

  test("inventory endpoints are admin-only and tenant-scoped", async () => {
    const fixture = await setup("inventory-tenant-a")
    await addIngredient(fixture)

    const other = await setup("inventory-tenant-b")
    const otherLow = await request(app)
      .get("/api/v1/admin/inventory/low-stock")
      .set(header(other))
    expect(otherLow.status).toBe(200)
    expect(otherLow.body.data).toHaveLength(0)

    const otherIngredients = await request(app)
      .get("/api/v1/admin/inventory/ingredients")
      .set(header(other))
    expect(otherIngredients.status).toBe(200)
    expect(otherIngredients.body.data).toHaveLength(0)

    const waiter = await createSignedInTenant({
      slug: "inventory-waiter",
      roles: ["Waiter"],
    })
    await createBranch(waiter.organizationId)
    const asWaiter = await request(app)
      .get("/api/v1/admin/inventory/low-stock")
      .set("Host", tenantHost(waiter.slug))
      .set("Origin", tenantOrigin(waiter.slug))
      .set("Cookie", waiter.cookie)
    expect(asWaiter.status).toBe(403)
  })
})
