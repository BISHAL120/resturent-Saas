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
import { resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
})

const address = {
  line1: "House 24, Road 7",
  area: "Dhanmondi",
  city: "Dhaka",
  postcode: "1205",
  landmark: "Blue gate",
}

async function setup(delivery?: {
  deliveryEnabled?: boolean
  deliveryFeeMinor?: number
  deliveryFreeAboveMinor?: number | null
  deliveryMinOrderMinor?: number
  deliveryEtaMinutes?: number | null
}) {
  const tenant = await createSignedInTenant({
    slug: "delivery-" + Math.random().toString(36).slice(2, 8),
  })
  const branch = await createBranch(tenant.organizationId, {
    taxRateBps: 825,
    serviceChargeBps: 0,
    deliveryEnabled: delivery?.deliveryEnabled ?? true,
    deliveryFeeMinor: delivery?.deliveryFeeMinor ?? 300,
    deliveryFreeAboveMinor:
      delivery?.deliveryFreeAboveMinor === undefined
        ? 3000
        : delivery.deliveryFreeAboveMinor,
    deliveryMinOrderMinor: delivery?.deliveryMinOrderMinor ?? 0,
    deliveryEtaMinutes: delivery?.deliveryEtaMinutes ?? 30,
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
      name: "Ribeye",
      priceMinor: 1000,
      station: "Grill",
    })
  expect(item.status).toBe(201)

  return {
    tenant,
    branch,
    itemId: item.body.data.id as string,
  }
}

function quote(fixture: Awaited<ReturnType<typeof setup>>, quantity: number) {
  return request(app)
    .post("/api/v1/storefront/quote")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .send({
      channel: "delivery",
      items: [{ menuItemId: fixture.itemId, quantity }],
    })
}

function place(
  fixture: Awaited<ReturnType<typeof setup>>,
  overrides: Record<string, unknown> = {},
) {
  return request(app)
    .post("/api/v1/storefront/orders")
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Idempotency-Key", "delivery-key-" + Math.random().toString(36).slice(2))
    .send({
      channel: "delivery",
      items: [{ menuItemId: fixture.itemId, quantity: 1 }],
      guestPhone: "+8801700000000",
      deliveryAddress: address,
      ...overrides,
    })
}

function staff(
  fixture: Awaited<ReturnType<typeof setup>>,
  orderId: string,
  action: "assign" | "out-for-delivery" | "delivered",
  body?: unknown,
  cookie?: string,
) {
  return request(app)
    .post("/api/v1/staff/orders/" + orderId + "/delivery/" + action)
    .set("Host", tenantHost(fixture.tenant.slug))
    .set("Origin", tenantOrigin(fixture.tenant.slug))
    .set("Cookie", cookie ?? fixture.tenant.cookie)
    .send(body as object | undefined)
}

describe("delivery pricing and validation", () => {
  test("quotes a flat fee, waives it above the threshold and includes it in the total", async () => {
    const fixture = await setup()

    const small = await quote(fixture, 1)
    expect(small.status).toBe(200)
    expect(small.body.data.subtotalMinor).toBe(1000)
    expect(small.body.data.taxMinor).toBe(83)
    expect(small.body.data.deliveryFeeMinor).toBe(300)
    expect(small.body.data.totalMinor).toBe(1383)
    expect(small.body.data.meetsDeliveryMinimum).toBe(true)
    expect(small.body.data.deliveryEtaMinutes).toBe(30)

    const free = await quote(fixture, 3)
    expect(free.status).toBe(200)
    expect(free.body.data.subtotalMinor).toBe(3000)
    expect(free.body.data.deliveryFeeMinor).toBe(0)
    expect(free.body.data.totalMinor).toBe(3248)
  })

  test("enforces the delivery minimum at checkout but still quotes below it", async () => {
    const fixture = await setup({ deliveryMinOrderMinor: 2000 })

    const quoted = await quote(fixture, 1)
    expect(quoted.status).toBe(200)
    expect(quoted.body.data.meetsDeliveryMinimum).toBe(false)
    expect(quoted.body.data.deliveryMinOrderMinor).toBe(2000)

    const rejected = await place(fixture)
    expect(rejected.status).toBe(409)
    expect(rejected.body.error.code).toBe("STATE_CONFLICT")

    const accepted = await place(fixture, {
      items: [{ menuItemId: fixture.itemId, quantity: 2 }],
    })
    expect(accepted.status).toBe(201)
    expect(accepted.body.data.order.totalMinor).toBe(2465)
  })

  test("rejects delivery when the branch has it disabled", async () => {
    const fixture = await setup({ deliveryEnabled: false })

    const quoted = await quote(fixture, 1)
    expect(quoted.status).toBe(409)
    expect(quoted.body.error.code).toBe("STATE_CONFLICT")

    const rejected = await place(fixture)
    expect(rejected.status).toBe(409)
    expect(rejected.body.error.code).toBe("STATE_CONFLICT")
  })

  test("validates the address, the contact phone and rejects client-set fees", async () => {
    const fixture = await setup()

    const badAddress = await place(fixture, {
      deliveryAddress: { line1: "No area or city" },
    })
    expect(badAddress.status).toBe(400)
    expect(badAddress.body.error.code).toBe("VALIDATION_ERROR")
    expect(badAddress.body.error.details.fields["deliveryAddress.area"]).toBeTruthy()

    const noPhone = await place(fixture, { guestPhone: "" })
    expect(noPhone.status).toBe(400)
    expect(noPhone.body.error.code).toBe("VALIDATION_ERROR")
    expect(noPhone.body.error.details.fields.guestPhone).toBeTruthy()

    const tampered = await place(fixture, { deliveryFeeMinor: 0 })
    expect(tampered.status).toBe(400)
    expect(tampered.body.error.code).toBe("VALIDATION_ERROR")
  })
})

describe("delivery staff transitions", () => {
  test("assign → ready → out for delivery → delivered with guest tracking", async () => {
    const fixture = await setup()
    const placed = await place(fixture)
    expect(placed.status).toBe(201)

    const order = placed.body.data.order
    const orderId = order.id as string
    expect(order.channel).toBe("delivery")
    expect(order.deliveryStatus).toBe("pending")
    expect(order.deliveryFeeMinor).toBe(300)
    expect(order.deliveryAddress.line1).toBe(address.line1)

    const assigned = await staff(fixture, orderId, "assign", {
      assigneeName: "Rafiq",
    })
    expect(assigned.status).toBe(200)
    expect(assigned.body.data.deliveryStatus).toBe("assigned")
    expect(assigned.body.data.deliveryAssigneeName).toBe("Rafiq")
    expect(assigned.body.data.deliveryAssignedAt).toBeTruthy()

    // Cannot leave before the kitchen marks the order ready.
    const tooEarlyDispatch = await staff(fixture, orderId, "out-for-delivery")
    expect(tooEarlyDispatch.status).toBe(409)

    // Cannot be delivered before it is out for delivery.
    const tooEarlyDelivery = await staff(fixture, orderId, "delivered")
    expect(tooEarlyDelivery.status).toBe(409)

    const accepted = await request(app)
      .post("/api/v1/manager/orders/" + orderId + "/accept")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(accepted.status).toBe(200)

    const itemId = order.items[0].id as string
    await request(app)
      .post("/api/v1/kitchen/items/" + itemId + "/start")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
      .expect(200)
    const ready = await request(app)
      .post("/api/v1/kitchen/items/" + itemId + "/ready")
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", fixture.tenant.cookie)
    expect(ready.status).toBe(200)
    expect(ready.body.data.status).toBe("ready")

    const dispatched = await staff(fixture, orderId, "out-for-delivery")
    expect(dispatched.status).toBe(200)
    expect(dispatched.body.data.status).toBe("ready")
    expect(dispatched.body.data.deliveryStatus).toBe("out_for_delivery")
    expect(dispatched.body.data.deliveryOutForDeliveryAt).toBeTruthy()

    const delivered = await staff(fixture, orderId, "delivered")
    expect(delivered.status).toBe(200)
    expect(delivered.body.data.status).toBe("completed")
    expect(delivered.body.data.deliveryStatus).toBe("delivered")
    expect(delivered.body.data.deliveryDeliveredAt).toBeTruthy()

    const tracked = await request(app)
      .get("/api/v1/storefront/orders/" + order.publicReference)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("x-order-token", placed.body.data.trackingToken)
    expect(tracked.status).toBe(200)
    expect(tracked.body.data.order.deliveryStatus).toBe("delivered")
    expect(tracked.body.data.deliveryEtaMinutes).toBe(30)
    const keys = tracked.body.data.timeline.map(
      (step: { key: string }) => step.key,
    )
    expect(keys).toContain("out_for_delivery")
    expect(keys).toContain("delivered")
  })

  test("enforces RBAC and tenant scope on delivery actions", async () => {
    const fixture = await setup()
    const placed = await place(fixture)
    const orderId = placed.body.data.order.id as string

    const waiter = await createUser({ email: "delivery-waiter@test.local" })
    await addMember(fixture.tenant.organizationId, waiter.id, ["Waiter"])
    const waiterCookie = await signInCookie(waiter.id)
    const allowed = await staff(
      fixture,
      orderId,
      "assign",
      { assigneeName: "Waiter Courier" },
      waiterCookie,
    )
    expect(allowed.status).toBe(200)

    const kitchen = await createUser({ email: "delivery-kitchen@test.local" })
    await addMember(fixture.tenant.organizationId, kitchen.id, ["Kitchen"])
    const kitchenCookie = await signInCookie(kitchen.id)
    const forbidden = await staff(
      fixture,
      orderId,
      "assign",
      { assigneeName: "Nope" },
      kitchenCookie,
    )
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe("FORBIDDEN")

    const other = await createSignedInTenant({ slug: "delivery-other" })
    const crossTenant = await request(app)
      .post(
        "/api/v1/staff/orders/" + orderId + "/delivery/delivered",
      )
      .set("Host", tenantHost(other.slug))
      .set("Origin", tenantOrigin(other.slug))
      .set("Cookie", other.cookie)
    expect(crossTenant.status).toBe(404)
    expect(crossTenant.body.error.code).toBe("NOT_FOUND")
  })
})
