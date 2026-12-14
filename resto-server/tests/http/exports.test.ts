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

async function setup(slug = "export-tenant") {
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

async function addOrder(
  fixture: Fixture,
  input: {
    reference: string
    placedAt: Date
    totalMinor: number
  },
) {
  return prisma.order.create({
    data: {
      organizationId: fixture.tenant.organizationId,
      branchId: fixture.branch.id,
      publicReference: input.reference,
      status: "completed",
      paymentStatus: "paid",
      subtotalMinor: input.totalMinor,
      totalMinor: input.totalMinor,
      currency: "USD",
      placedAt: input.placedAt,
      updatedAt: new Date(),
    },
    select: { id: true },
  })
}

describe("csv exports", () => {
  test("orders export honours the range and tenant scope", async () => {
    const fixture = await setup()
    const now = Date.now()
    await addOrder(fixture, {
      reference: "ORD-INRANGE",
      placedAt: new Date(now - 86_400_000),
      totalMinor: 1200,
    })
    await addOrder(fixture, {
      reference: "ORD-OUTSIDE",
      placedAt: new Date(now - 20 * 86_400_000),
      totalMinor: 900,
    })

    const other = await setup("export-tenant-b")
    await addOrder(other, {
      reference: "ORD-OTHER",
      placedAt: new Date(now - 86_400_000),
      totalMinor: 500,
    })

    const params =
      "?from=" +
      encodeURIComponent(new Date(now - 2 * 86_400_000).toISOString()) +
      "&to=" +
      encodeURIComponent(new Date(now + 86_400_000).toISOString())

    const response = await request(app)
      .get("/api/v1/admin/exports/orders" + params)
      .set(header(fixture))

    expect(response.status).toBe(200)
    expect(response.headers["content-type"]).toContain("text/csv")
    expect(response.headers["content-disposition"]).toContain("attachment")
    expect(response.text.split("\r\n")[0]).toContain("reference,placed_at")
    expect(response.text).toContain("ORD-INRANGE")
    expect(response.text).not.toContain("ORD-OUTSIDE")
    expect(response.text).not.toContain("ORD-OTHER")
  })

  test("sales and customer exports serialise rows", async () => {
    const fixture = await setup()
    await addOrder(fixture, {
      reference: "ORD-SALES",
      placedAt: new Date(),
      totalMinor: 1500,
    })
    await prisma.customer.create({
      data: {
        organizationId: fixture.tenant.organizationId,
        name: "Ayesha, Guest",
        email: "ayesha@example.com",
        visitCount: 3,
        totalSpentMinor: 4200,
        updatedAt: new Date(),
      },
    })

    const sales = await request(app)
      .get("/api/v1/admin/exports/sales")
      .set(header(fixture))
    expect(sales.status).toBe(200)
    expect(sales.text.split("\r\n")[0]).toBe("date,orders,gross_minor")
    expect(sales.text).not.toContain("ORD-SALES")

    const customers = await request(app)
      .get("/api/v1/admin/exports/customers")
      .set(header(fixture))
    expect(customers.status).toBe(200)
    expect(customers.text.split("\r\n")[0]).toContain("customer_id,name")
    expect(customers.text).toContain('"Ayesha, Guest"')
    expect(customers.text).toContain("ayesha@example.com")
  })

  test("exports are admin-only and reject unauthenticated callers", async () => {
    const fixture = await setup()
    const waiter = await createSignedInTenant({
      slug: "export-waiter",
      roles: ["Waiter"],
    })
    await createBranch(waiter.organizationId)

    const asWaiter = await request(app)
      .get("/api/v1/admin/exports/customers")
      .set("Host", tenantHost(waiter.slug))
      .set("Origin", tenantOrigin(waiter.slug))
      .set("Cookie", waiter.cookie)
    expect(asWaiter.status).toBe(403)

    const anonymous = await request(app)
      .get("/api/v1/admin/exports/customers")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
    expect(anonymous.status).toBe(401)
  })
})
