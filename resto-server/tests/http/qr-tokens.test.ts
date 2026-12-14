import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
} from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
})

type Fixture = Awaited<ReturnType<typeof setup>>

async function setup(slug = "qr-tenant") {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId)
  const table = await prisma.table.create({
    data: {
      organizationId: tenant.organizationId,
      branchId: branch.id,
      label: "T1",
      zone: "Main",
      seats: 4,
    },
    select: { id: true, label: true },
  })
  const category = await prisma.menuCategory.create({
    data: {
      organizationId: tenant.organizationId,
      name: "Mains",
      slug: "mains",
      position: 1,
    },
    select: { id: true },
  })
  const item = await prisma.menuItem.create({
    data: {
      organizationId: tenant.organizationId,
      categoryId: category.id,
      name: "Ribeye",
      priceMinor: 1000,
      station: "Grill",
    },
    select: { id: true },
  })
  return { tenant, branch, table, item }
}

function adminGet(slug: string, cookie: string, path: string) {
  return request(app).get(path).set("Host", tenantHost(slug)).set("Cookie", cookie)
}

function adminPost(slug: string, cookie: string, path: string) {
  return request(app)
    .post(path)
    .set("Host", tenantHost(slug))
    .set("Origin", tenantOrigin(slug))
    .set("Cookie", cookie)
}

function guestGet(slug: string, path: string) {
  return request(app).get(path).set("Host", tenantHost(slug))
}

function placeOrder(
  fixture: Fixture,
  key: string,
  body: Record<string, unknown>,
) {
  return request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Idempotency-Key", key)
    .send(body)
}

async function currentQr(fixture: Fixture) {
  const response = await adminGet(
    fixture.tenant.slug,
    fixture.tenant.cookie,
    "/api/v1/admin/tables/" + fixture.table.id + "/qr",
  )
  expect(response.status).toBe(200)
  return response.body.data as {
    tableId: string
    version: number
    status: string
    token: string
    url: string
  }
}

describe("table QR tokens", () => {
  test("admin auth and role are required", async () => {
    const fixture = await setup()

    const missing = await request(app)
      .get("/api/v1/admin/tables/" + fixture.table.id + "/qr")
      .set("Host", tenantHost(fixture.tenant.slug))
    expect(missing.status).toBe(401)
    expect(missing.body.error.code).toBe("UNAUTHENTICATED")

    const waiter = await createUser()
    await addMember(fixture.tenant.organizationId, waiter.id, ["Waiter"])
    const cookie = await signInCookie(waiter.id)

    const forbidden = await adminGet(
      fixture.tenant.slug,
      cookie,
      "/api/v1/admin/tables/" + fixture.table.id + "/qr",
    )
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe("FORBIDDEN")
  })

  test("returns an active token and rotating invalidates the old code", async () => {
    const fixture = await setup()
    const current = await currentQr(fixture)

    expect(current.status).toBe("active")
    expect(current.version).toBe(1)
    expect(current.url).toContain("/t/")
    expect(current.token.length).toBeGreaterThan(20)

    const resolved = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(current.token),
    )
    expect(resolved.status).toBe(200)
    expect(resolved.body.data.organization.slug).toBe(fixture.tenant.slug)
    expect(resolved.body.data.branch.name).toBe("Main Dining")
    expect(resolved.body.data.table.label).toBe("T1")

    const rotated = await adminPost(
      fixture.tenant.slug,
      fixture.tenant.cookie,
      "/api/v1/admin/tables/" + fixture.table.id + "/qr",
    )
    expect(rotated.status).toBe(200)
    expect(rotated.body.data.version).toBe(2)
    expect(rotated.body.data.token).not.toBe(current.token)

    const stale = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(current.token),
    )
    expect(stale.status).toBe(410)
    expect(stale.body.error.code).toBe("GONE")

    const fresh = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(rotated.body.data.token),
    )
    expect(fresh.status).toBe(200)
  })

  test("rejects tampered and unknown tokens with 404", async () => {
    const fixture = await setup()
    const current = await currentQr(fixture)

    const tampered =
      current.token.slice(0, -1) +
      (current.token.endsWith("A") ? "B" : "A")
    const bad = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(tampered),
    )
    expect(bad.status).toBe(404)
    expect(bad.body.error.code).toBe("NOT_FOUND")

    const unknown = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/not-a-token",
    )
    expect(unknown.status).toBe(404)
    expect(unknown.body.error.code).toBe("NOT_FOUND")
  })

  test("revoking stops resolution until the table is rotated again", async () => {
    const fixture = await setup()
    const current = await currentQr(fixture)

    const revoked = await adminPost(
      fixture.tenant.slug,
      fixture.tenant.cookie,
      "/api/v1/admin/tables/" + fixture.table.id + "/qr/revoke",
    )
    expect(revoked.status).toBe(200)
    expect(revoked.body.data.status).toBe("revoked")

    const gone = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(current.token),
    )
    expect(gone.status).toBe(410)
    expect(gone.body.error.code).toBe("GONE")

    const rotated = await adminPost(
      fixture.tenant.slug,
      fixture.tenant.cookie,
      "/api/v1/admin/tables/" + fixture.table.id + "/qr",
    )
    expect(rotated.status).toBe(200)
    expect(rotated.body.data.status).toBe("active")

    const resolved = await guestGet(
      fixture.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(rotated.body.data.token),
    )
    expect(resolved.status).toBe(200)
  })

  test("a token printed for another tenant does not resolve", async () => {
    const alpha = await setup("qr-alpha")
    const beta = await setup("qr-beta")
    const betaQr = await currentQr(beta)

    const cross = await guestGet(
      alpha.tenant.slug,
      "/api/v1/public/qr/" + encodeURIComponent(betaQr.token),
    )
    expect(cross.status).toBe(404)
    expect(cross.body.error.code).toBe("NOT_FOUND")
  })

  test("order creation verifies the token against the requested table", async () => {
    const fixture = await setup()
    const current = await currentQr(fixture)
    const otherTable = await prisma.table.create({
      data: {
        organizationId: fixture.tenant.organizationId,
        branchId: fixture.branch.id,
        label: "T2",
        zone: "Main",
        seats: 2,
      },
      select: { id: true },
    })

    const valid = await placeOrder(fixture, "qr-order-valid-1", {
      channel: "dine_in",
      tableId: fixture.table.id,
      qrToken: current.token,
      items: [{ menuItemId: fixture.item.id, quantity: 1 }],
    })
    expect(valid.status).toBe(201)
    expect(valid.body.data.order.channel).toBe("dine_in")

    const swapped = await placeOrder(fixture, "qr-order-swapped-1", {
      channel: "dine_in",
      tableId: otherTable.id,
      qrToken: current.token,
      items: [{ menuItemId: fixture.item.id, quantity: 1 }],
    })
    expect(swapped.status).toBe(400)
    expect(swapped.body.error.code).toBe("VALIDATION_ERROR")

    const tampered =
      current.token.slice(0, -1) +
      (current.token.endsWith("A") ? "B" : "A")
    const badToken = await placeOrder(fixture, "qr-order-tampered-1", {
      channel: "dine_in",
      tableId: fixture.table.id,
      qrToken: tampered,
      items: [{ menuItemId: fixture.item.id, quantity: 1 }],
    })
    expect(badToken.status).toBe(400)
    expect(badToken.body.error.code).toBe("VALIDATION_ERROR")

    const manual = await placeOrder(fixture, "qr-order-manual-1", {
      channel: "dine_in",
      tableId: fixture.table.id,
      items: [{ menuItemId: fixture.item.id, quantity: 1 }],
    })
    expect(manual.status).toBe(201)
  })

  test("a revoked token cannot place an order", async () => {
    const fixture = await setup()
    const current = await currentQr(fixture)
    await adminPost(
      fixture.tenant.slug,
      fixture.tenant.cookie,
      "/api/v1/admin/tables/" + fixture.table.id + "/qr/revoke",
    )

    const rejected = await placeOrder(fixture, "qr-order-revoked-1", {
      channel: "dine_in",
      tableId: fixture.table.id,
      qrToken: current.token,
      items: [{ menuItemId: fixture.item.id, quantity: 1 }],
    })
    expect(rejected.status).toBe(410)
    expect(rejected.body.error.code).toBe("GONE")
  })
})
