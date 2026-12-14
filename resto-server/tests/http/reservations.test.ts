import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import { createBranch, createSignedInTenant } from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

const VISITOR_A = "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10"
const VISITOR_B = "1b4e28ba-2fa1-4d3b-883f-0016d3cca427"

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
})

function slotIn(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString()
}

async function setup(slug = "reservation-tenant") {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId)
  return { tenant, branch }
}

async function addTable(
  organizationId: string,
  branchId: string,
  label: string,
  seats: number,
) {
  return prisma.table.create({
    data: {
      organizationId,
      branchId,
      label,
      seats,
      zone: "Main",
      updatedAt: new Date(),
    },
    select: { id: true, label: true },
  })
}

type Fixture = Awaited<ReturnType<typeof setup>>

function guest(slug: string) {
  return {
    post: (path: string, body?: unknown) =>
      request(app)
        .post(path)
        .set("Host", tenantHost(slug))
        .set("Origin", tenantOrigin(slug))
        .send(body as object | undefined),
    get: (path: string) =>
      request(app).get(path).set("Host", tenantHost(slug)),
  }
}

function staffRequest(tenant: Fixture["tenant"]) {
  return {
    get: (path: string) =>
      request(app)
        .get(path)
        .set("Host", tenantHost(tenant.slug))
        .set("Origin", tenantOrigin(tenant.slug))
        .set("Cookie", tenant.cookie),
    post: (path: string, body?: unknown) =>
      request(app)
        .post(path)
        .set("Host", tenantHost(tenant.slug))
        .set("Origin", tenantOrigin(tenant.slug))
        .set("Cookie", tenant.cookie)
        .send(body as object | undefined),
  }
}

async function book(
  fixture: Fixture,
  input: { visitorId?: string; partySize?: number; at?: string } = {},
) {
  return guest(fixture.tenant.slug).post("/api/v1/storefront/reservations", {
    visitorId: input.visitorId ?? VISITOR_A,
    guestName: "Ayesha Rahman",
    guestPhone: "+8801700000001",
    partySize: input.partySize ?? 2,
    reservationAt: input.at ?? slotIn(48),
    note: "Window seat if possible",
  })
}

describe("reservations", () => {
  test("assigns a table and rejects the same slot when none is left", async () => {
    const fixture = await setup()
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T1", 4)

    const first = await book(fixture)
    expect(first.status).toBe(201)
    expect(first.body.data.status).toBe("pending")
    expect(first.body.data.tableLabel).toBe("T1")

    const second = await book(fixture)
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe("STATE_CONFLICT")

    expect(
      await prisma.reservation.count({
        where: { organizationId: fixture.tenant.organizationId },
      }),
    ).toBe(1)
  })

  test("spreads concurrent same-slot bookings across fitting tables", async () => {
    const fixture = await setup()
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T1", 2)
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T2", 4)

    const [first, second] = await Promise.all([book(fixture), book(fixture)])

    expect([first.status, second.status]).toEqual([201, 201])
    expect(first.body.data.tableId).not.toBe(second.body.data.tableId)
    expect(
      await prisma.reservation.count({
        where: { organizationId: fixture.tenant.organizationId },
      }),
    ).toBe(2)
  })

  test("admin confirm holds the table and seat opens the session", async () => {
    const fixture = await setup()
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T4", 4)
    const created = await book(fixture)
    const reservationId = created.body.data.id as string

    const staff = staffRequest(fixture.tenant)
    const list = await staff.get("/api/v1/admin/reservations")
    expect(list.status).toBe(200)
    expect(list.body.data).toHaveLength(1)

    const confirmed = await staff.post(
      `/api/v1/admin/reservations/${reservationId}/confirm`,
    )
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data.status).toBe("confirmed")

    const reservedTable = await prisma.table.findFirstOrThrow({
      where: { organizationId: fixture.tenant.organizationId, label: "T4" },
      select: { id: true, status: true },
    })
    expect(reservedTable.status).toBe("reserved")

    const seated = await staff.post(
      `/api/v1/admin/reservations/${reservationId}/seat`,
    )
    expect(seated.status).toBe(200)
    expect(seated.body.data.status).toBe("seated")
    expect(seated.body.data.tableSessionId).toBeTruthy()

    const table = await prisma.table.findUniqueOrThrow({
      where: { id: reservedTable.id },
      select: { status: true },
    })
    expect(table.status).toBe("occupied")
    expect(
      await prisma.tableSession.count({
        where: {
          organizationId: fixture.tenant.organizationId,
          tableId: reservedTable.id,
          status: "open",
        },
      }),
    ).toBe(1)

    const guestList = await guest(fixture.tenant.slug).get(
      "/api/v1/storefront/reservations?visitorId=" + VISITOR_A,
    )
    expect(guestList.status).toBe(200)
    expect(guestList.body.data[0].status).toBe("seated")
  })

  test("tenant isolation: another workspace cannot read or cancel the booking", async () => {
    const fixture = await setup("reservation-tenant-a")
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T1", 4)
    const created = await book(fixture)
    expect(created.status).toBe(201)

    const other = await setup("reservation-tenant-b")
    await addTable(other.tenant.organizationId, other.branch.id, "T1", 4)

    const list = await guest(other.tenant.slug).get(
      "/api/v1/storefront/reservations?visitorId=" + VISITOR_A,
    )
    expect(list.status).toBe(200)
    expect(list.body.data).toHaveLength(0)

    const adminList = await staffRequest(other.tenant).get(
      "/api/v1/admin/reservations",
    )
    expect(adminList.status).toBe(200)
    expect(adminList.body.data).toHaveLength(0)

    const cancel = await guest(other.tenant.slug).post(
      `/api/v1/storefront/reservations/${created.body.data.id}/cancel`,
      { visitorId: VISITOR_A },
    )
    expect(cancel.status).toBe(404)
  })

  test("RBAC: only admins can manage reservations", async () => {
    const waiter = await createSignedInTenant({
      slug: "reservation-waiter",
      roles: ["Waiter"],
    })
    await createBranch(waiter.organizationId)

    const waiterList = await request(app)
      .get("/api/v1/admin/reservations")
      .set("Host", tenantHost(waiter.slug))
      .set("Origin", tenantOrigin(waiter.slug))
      .set("Cookie", waiter.cookie)
    expect(waiterList.status).toBe(403)
    expect(waiterList.body.error.code).toBe("FORBIDDEN")

    const anonymous = await request(app)
      .get("/api/v1/admin/reservations")
      .set("Host", tenantHost(waiter.slug))
      .set("Origin", tenantOrigin(waiter.slug))
    expect(anonymous.status).toBe(401)
  })

  test("a guest can cancel only their own reservation", async () => {
    const fixture = await setup()
    await addTable(fixture.tenant.organizationId, fixture.branch.id, "T1", 4)
    const created = await book(fixture)
    const reservationId = created.body.data.id as string

    const wrongVisitor = await guest(fixture.tenant.slug).post(
      `/api/v1/storefront/reservations/${reservationId}/cancel`,
      { visitorId: VISITOR_B },
    )
    expect(wrongVisitor.status).toBe(404)

    const cancelled = await guest(fixture.tenant.slug).post(
      `/api/v1/storefront/reservations/${reservationId}/cancel`,
      { visitorId: VISITOR_A },
    )
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.data.status).toBe("cancelled")
  })
})
