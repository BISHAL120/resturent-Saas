import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { addMember, createBranch, createSignedInTenant, createUser, signInCookie } from "../helpers/factories"
import { resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
})

async function setupOrderFixture() {
  const tenant = await createSignedInTenant({ slug: "orders-tenant" })
  const branch = await createBranch(tenant.organizationId, {
    taxRateBps: 825,
    serviceChargeBps: 0,
  })

  const category = await request(app)
    .post("/api/v1/admin/menu/categories")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ name: "Mains" })
  expect(category.status).toBe(201)

  const item = await request(app)
    .post("/api/v1/admin/menu/items")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({
      categoryId: category.body.data.id,
      name: "Steak",
      priceMinor: 1000,
      station: "Grill",
    })
  expect(item.status).toBe(201)

  const table = await request(app)
    .post("/api/v1/admin/tables")
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ label: "T1", seats: 4, branchId: branch.id })
  expect(table.status).toBe(201)

  const seated = await request(app)
    .post(`/api/v1/waiter/tables/${table.body.data.id}/seat`)
    .set("Host", tenantHost(tenant.slug))
    .set("Origin", tenantOrigin(tenant.slug))
    .set("Cookie", tenant.cookie)
    .send({ guestCount: 2 })
  expect(seated.status).toBe(201)

  return {
    tenant,
    branch,
    itemId: item.body.data.id as string,
    tableId: table.body.data.id as string,
    tableSessionId: seated.body.data.session.id as string,
  }
}

describe("orders and manual payments", () => {
  test("waiter order is idempotent and completes through the full service flow", async () => {
    const fixture = await setupOrderFixture()
    const key = "order-key-12345"
    const body = {
      tableSessionId: fixture.tableSessionId,
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
    }

    const created = await request(app)
      .post("/api/v1/waiter/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", key)
      .send(body)
    expect(created.status).toBe(201)
    expect(created.body.data.totalMinor).toBe(1083)

    const replay = await request(app)
      .post("/api/v1/waiter/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", key)
      .send(body)
    expect(replay.status).toBe(201)
    expect(replay.body.data.id).toBe(created.body.data.id)

    const conflict = await request(app)
      .post("/api/v1/waiter/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", key)
      .send({ ...body, items: [{ menuItemId: fixture.itemId, quantity: 2 }] })
    expect(conflict.status).toBe(409)
    expect(conflict.body.error.code).toBe("IDEMPOTENCY_CONFLICT")

    const orderId = created.body.data.id as string
    const itemId = created.body.data.items[0].id as string

    const accepted = await request(app)
      .post(`/api/v1/manager/orders/${orderId}/accept`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(accepted.status).toBe(200)

    const started = await request(app)
      .post(`/api/v1/kitchen/items/${itemId}/start`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(started.status).toBe(200)

    const ready = await request(app)
      .post(`/api/v1/kitchen/items/${itemId}/ready`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(ready.status).toBe(200)

    const served = await request(app)
      .post(`/api/v1/waiter/orders/${orderId}/items/${itemId}/serve`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(served.status).toBe(200)
    expect(served.body.data.status).toBe("served")

    const captured = await request(app)
      .post(`/api/v1/waiter/orders/${orderId}/payments`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "payment-key-12345")
      .send({ method: "cash", amountMinor: 1083 })
    expect(captured.status).toBe(201)
    expect(captured.body.data.balance.balanceMinor).toBe(0)

    const order = await request(app)
      .get(`/api/v1/admin/orders/${orderId}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(order.status).toBe(200)
    expect(order.body.data.paymentStatus).toBe("paid")
    expect(order.body.data.status).toBe("completed")

    const refund = await request(app)
      .post(`/api/v1/admin/payments/${captured.body.data.payment.id}/refund`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({ amountMinor: 1083, reason: "manual refund" })
    expect(refund.status).toBe(200)

    const refunded = await request(app)
      .get(`/api/v1/admin/orders/${orderId}`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(refunded.body.data.paymentStatus).toBe("refunded")
  })

  test("stock is deducted on accept and restored on cancel", async () => {
    const fixture = await setupOrderFixture()
    const ingredient = await request(app)
      .post("/api/v1/admin/inventory/ingredients")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({
        name: "Steak",
        sku: "STK-1",
        unit: "ea",
        quantity: 10,
        reorderLevel: 2,
      })
    expect(ingredient.status).toBe(201)

    const recipe = await request(app)
      .put(`/api/v1/admin/menu/items/${fixture.itemId}/recipe`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({ lines: [{ ingredientId: ingredient.body.data.id, quantity: 2 }] })
    expect(recipe.status).toBe(200)

    const order = await request(app)
      .post("/api/v1/waiter/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "stock-order-12345")
      .send({
        tableSessionId: fixture.tableSessionId,
        items: [{ menuItemId: fixture.itemId, quantity: 3 }],
      })
    expect(order.status).toBe(201)

    await request(app)
      .post(`/api/v1/manager/orders/${order.body.data.id}/accept`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .expect(200)

    const afterAccept = await request(app)
      .get("/api/v1/admin/inventory/ingredients")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(afterAccept.body.data[0].quantity).toBe(4)

    await request(app)
      .post(`/api/v1/admin/orders/${order.body.data.id}/cancel`)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .send({ reason: "test cancellation" })
      .expect(200)

    const afterCancel = await request(app)
      .get("/api/v1/admin/inventory/ingredients")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(afterCancel.body.data[0].quantity).toBe(10)
  })

  test("a different tenant cannot read another tenant's order", async () => {
    const fixture = await setupOrderFixture()
    const other = await createSignedInTenant({ slug: "other-tenant" })
    const user = await createUser({ email: "other-admin@test.local" })
    await addMember(fixture.tenant.organizationId, user.id, ["Admin"])
    const crossCookie = await signInCookie(user.id)

    const order = await request(app)
      .post("/api/v1/waiter/orders")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .set("Idempotency-Key", "cross-order-12345")
      .send({
        tableSessionId: fixture.tableSessionId,
        items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      })
    expect(order.status).toBe(201)

    const res = await request(app)
      .get(`/api/v1/admin/orders/${order.body.data.id}`)
      .set("Host", tenantHost(other.slug))
      .set("Cookie", crossCookie)
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe("FORBIDDEN")
  })
})
