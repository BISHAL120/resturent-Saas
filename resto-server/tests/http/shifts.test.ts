import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { resetRateLimits } from "@/lib/platform/rate-limit"
import {
  addMember,
  createBranch,
  createSignedInTenant,
  createUser,
  signInCookie,
  type TestTenant,
} from "../helpers/factories"
import { prisma, resetDatabase } from "../helpers/db"
import { tenantHost, tenantOrigin } from "../helpers/http"

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
  resetRateLimits()
})

async function setup(slug = "shift-tenant") {
  const tenant = await createSignedInTenant({ slug })
  const branch = await createBranch(tenant.organizationId)
  const employee = await request(app)
    .post("/api/v1/admin/employees")
    .set(header(tenant))
    .send({ name: "Ayesha Rahman", roleTitle: "Waiter" })
  expect(employee.status).toBe(201)
  return {
    tenant,
    branch,
    employeeId: employee.body.data.id as string,
  }
}

type Fixture = Awaited<ReturnType<typeof setup>>

function header(tenant: TestTenant) {
  return {
    Host: tenantHost(tenant.slug),
    Origin: tenantOrigin(tenant.slug),
    Cookie: tenant.cookie,
  }
}

function inHours(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString()
}

async function createShift(
  fixture: Fixture,
  input?: { startsAt?: string; endsAt?: string; employeeId?: string },
) {
  return request(app)
    .post("/api/v1/admin/shifts")
    .set(header(fixture.tenant))
    .send({
      employeeId: input?.employeeId ?? fixture.employeeId,
      startsAt: input?.startsAt ?? inHours(2),
      endsAt: input?.endsAt ?? inHours(8),
      roleTitle: "Waiter",
      station: "Floor",
    })
}

async function listShifts(fixture: Fixture, query = "") {
  return request(app)
    .get("/api/v1/admin/shifts" + query)
    .set(header(fixture.tenant))
}

describe("employee shifts", () => {
  test("admin can schedule, list, reschedule and delete a shift", async () => {
    const fixture = await setup()
    const params =
      "?from=" +
      encodeURIComponent(inHours(0)) +
      "&to=" +
      encodeURIComponent(inHours(48))

    const created = await createShift(fixture)
    expect(created.status).toBe(201)
    const shiftId = created.body.data.id as string
    expect(created.body.data.employeeName).toBe("Ayesha Rahman")

    const list = await listShifts(fixture, params)
    expect(list.status).toBe(200)
    expect(list.body.data).toHaveLength(1)
    expect(list.body.data[0].id).toBe(shiftId)

    const rescheduled = await request(app)
      .patch(`/api/v1/admin/shifts/${shiftId}`)
      .set(header(fixture.tenant))
      .send({ startsAt: inHours(12), endsAt: inHours(16), station: "Bar" })
    expect(rescheduled.status).toBe(200)
    expect(rescheduled.body.data.station).toBe("Bar")

    const removed = await request(app)
      .delete(`/api/v1/admin/shifts/${shiftId}`)
      .set(header(fixture.tenant))
    expect(removed.status).toBe(200)

    expect((await listShifts(fixture, params)).body.data).toHaveLength(0)
  })

  test("rejects overlapping shifts and invalid windows", async () => {
    const fixture = await setup()
    expect((await createShift(fixture)).status).toBe(201)

    const overlap = await createShift(fixture, {
      startsAt: inHours(4),
      endsAt: inHours(10),
    })
    expect(overlap.status).toBe(409)
    expect(overlap.body.error.code).toBe("STATE_CONFLICT")

    const invalid = await createShift(fixture, {
      startsAt: inHours(20),
      endsAt: inHours(18),
    })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR")
  })

  test("waiter and kitchen staff see their own shifts only", async () => {
    const fixture = await setup()

    const waiterUser = await createUser({ name: "Waiter One" })
    await addMember(fixture.tenant.organizationId, waiterUser.id, ["Waiter"])
    const waiterEmployee = await prisma.employee.create({
      data: {
        organizationId: fixture.tenant.organizationId,
        userId: waiterUser.id,
        name: "Waiter One",
        email: waiterUser.email,
        roleTitle: "Waiter",
        updatedAt: new Date(),
      },
      select: { id: true },
    })
    const waiterCookie = await signInCookie(waiterUser.id)

    expect(
      (await createShift(fixture, { employeeId: waiterEmployee.id })).status,
    ).toBe(201)

    const otherUser = await createUser({ name: "Waiter Two" })
    await addMember(fixture.tenant.organizationId, otherUser.id, ["Waiter"])
    await prisma.employee.create({
      data: {
        organizationId: fixture.tenant.organizationId,
        userId: otherUser.id,
        name: "Waiter Two",
        email: otherUser.email,
        roleTitle: "Waiter",
        updatedAt: new Date(),
      },
    })
    const otherCookie = await signInCookie(otherUser.id)

    const params =
      "?from=" +
      encodeURIComponent(inHours(0)) +
      "&to=" +
      encodeURIComponent(inHours(48))

    const mine = await request(app)
      .get("/api/v1/staff/shifts" + params)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", waiterCookie)
    expect(mine.status).toBe(200)
    expect(mine.body.data).toHaveLength(1)
    expect(mine.body.data[0].employeeName).toBe("Waiter One")

    const others = await request(app)
      .get("/api/v1/staff/shifts" + params)
      .set("Host", tenantHost(fixture.tenant.slug))
      .set("Origin", tenantOrigin(fixture.tenant.slug))
      .set("Cookie", otherCookie)
    expect(others.status).toBe(200)
    expect(others.body.data).toHaveLength(0)
  })

  test("shift writes are admin-only and tenant-scoped", async () => {
    const fixture = await setup("shift-tenant-a")
    const shift = await createShift(fixture)
    expect(shift.status).toBe(201)

    const waiter = await createSignedInTenant({
      slug: "shift-waiter",
      roles: ["Waiter"],
    })
    await createBranch(waiter.organizationId)
    const asWaiter = await request(app)
      .post("/api/v1/admin/shifts")
      .set(header(waiter))
      .send({
        employeeId: fixture.employeeId,
        startsAt: inHours(30),
        endsAt: inHours(36),
      })
    expect(asWaiter.status).toBe(403)

    const other = await setup("shift-tenant-b")
    expect((await listShifts(other)).body.data).toHaveLength(0)

    const crossTenant = await createShift(other, {
      employeeId: fixture.employeeId,
      startsAt: inHours(40),
      endsAt: inHours(44),
    })
    expect(crossTenant.status).toBe(404)
    expect(crossTenant.body.error.code).toBe("NOT_FOUND")
  })
})
