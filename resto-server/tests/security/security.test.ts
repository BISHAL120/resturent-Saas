import { beforeEach, describe, expect, test } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { prisma } from "@/lib/prisma"
import {
  addMember,
  createBranch,
  createInvitation,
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

describe("security and tenancy", () => {
  test("health reports the database", async () => {
    const res = await request(app).get("/api/health")
    expect(res.status).toBe(200)
    expect(res.body.status).toBe("ok")
    expect(res.body.db).toBe("up")
  })

  test("rejects unauthenticated tenant routes", async () => {
    const res = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost("unknown"))
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe("TENANT_NOT_FOUND")
  })

  test("creates a workspace, binds the tenant session and exposes context", async () => {
    const create = await request(app)
      .post("/api/workspaces")
      .set("Host", "localhost:4100")
      .set("Origin", "http://localhost:4100")
      .send({
        name: "Tenant One",
        slug: "tenant-one",
        plan: "Growth",
        email: "owner@tenant-one.test",
        password: "password123",
        userName: "Owner One",
      })

    expect(create.status).toBe(201)
    const organizationId = create.body.data.workspace.id as string
    const workspaceCookies = create.headers["set-cookie"] as unknown as string[]

    const signIn = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Host", tenantHost("tenant-one"))
      .set("Origin", tenantOrigin("tenant-one"))
      .send({ email: "owner@tenant-one.test", password: "password123" })
    expect(signIn.status).toBe(200)
    const tenantCookies = signIn.headers["set-cookie"] as unknown as string[]
    const cookie = tenantCookies.map((value) => value.split(";")[0]).join("; ")

    const context = await request(app)
      .get("/api/v1/context")
      .set("Host", tenantHost("tenant-one"))
      .set("Cookie", cookie)
    expect(context.status).toBe(200)
    expect(context.body.data.tenant.id).toBe(organizationId)
    expect(context.body.data.member.roles).toEqual(["Admin"])
    expect(context.body.data.session.activeOrganizationId).toBe(organizationId)

    expect(workspaceCookies.length).toBeGreaterThan(0)
  })

  test("allows a member to reach a tenant without an active-organization switch", async () => {
    const a = await createSignedInTenant({ slug: "tenant-a" })
    const b = await createSignedInTenant({ slug: "tenant-b" })
    await addMember(a.organizationId, b.userId, ["Admin"])

    const res = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost("tenant-a"))
      .set("Cookie", b.cookie)

    expect(res.status).toBe(200)
  })

  test("rejects a session that is not a member of the host tenant", async () => {
    await createSignedInTenant({ slug: "tenant-a" })
    const b = await createSignedInTenant({ slug: "tenant-b" })

    const res = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost("tenant-a"))
      .set("Cookie", b.cookie)

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe("FORBIDDEN")
  })

  test("does not mount Better Auth organization routes", async () => {
    const tenant = await createSignedInTenant()
    const res = await request(app)
      .post("/api/auth/organization/set-active")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", tenant.cookie)
      .send({ organizationId: tenant.organizationId })

    expect(res.status).toBe(404)
  })

  test("accepts an invitation and activates the member with its roles", async () => {
    const tenant = await createSignedInTenant()
    const invitee = await createUser({ email: "invitee@test.local" })
    const invitation = await createInvitation({
      organizationId: tenant.organizationId,
      email: invitee.email,
      roles: ["Manager"],
      inviterId: tenant.userId,
    })
    const cookie = await signInCookie(invitee.id)

    const res = await request(app)
      .post(`/api/v1/invitations/${invitation.id}/accept`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", cookie)

    expect(res.status).toBe(200)
    expect(res.body.data.roles).toEqual(["Manager"])
    expect(res.body.data.isActive).toBe(true)

    const member = await prisma.member.findUniqueOrThrow({
      where: {
        organizationId_userId: {
          organizationId: tenant.organizationId,
          userId: invitee.id,
        },
      },
      select: { roles: true, isActive: true },
    })
    expect(member.roles).toEqual(["Manager"])
    expect(member.isActive).toBe(true)
  })

  test("rejects an invitation for another email address", async () => {
    const tenant = await createSignedInTenant()
    const invitee = await createUser({ email: "invitee@test.local" })
    const other = await createUser({ email: "other@test.local" })
    const invitation = await createInvitation({
      organizationId: tenant.organizationId,
      email: other.email,
      roles: ["Waiter"],
      inviterId: tenant.userId,
    })
    const cookie = await signInCookie(invitee.id)

    const res = await request(app)
      .post(`/api/v1/invitations/${invitation.id}/accept`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", cookie)

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe("FORBIDDEN")
  })

  test("rejects expired and already-used invitations", async () => {
    const tenant = await createSignedInTenant()
    const invitee = await createUser({ email: "invitee@test.local" })
    const cookie = await signInCookie(invitee.id)

    const expired = await createInvitation({
      organizationId: tenant.organizationId,
      email: invitee.email,
      roles: ["Kitchen"],
      inviterId: tenant.userId,
      expiresAt: new Date(Date.now() - 60_000),
    })
    const expiredRes = await request(app)
      .post(`/api/v1/invitations/${expired.id}/accept`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", cookie)
    expect(expiredRes.status).toBe(409)
    expect(expiredRes.body.error.code).toBe("STATE_CONFLICT")

    const valid = await createInvitation({
      organizationId: tenant.organizationId,
      email: invitee.email,
      roles: ["Waiter"],
      inviterId: tenant.userId,
    })
    const first = await request(app)
      .post(`/api/v1/invitations/${valid.id}/accept`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", cookie)
    expect(first.status).toBe(200)

    const second = await request(app)
      .post(`/api/v1/invitations/${valid.id}/accept`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", cookie)
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe("STATE_CONFLICT")
  })

  test("blocks inactive members from panel APIs", async () => {
    const tenant = await createSignedInTenant({ active: false })
    const res = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", tenant.cookie)

    expect(res.status).toBe(403)
    expect(res.body.error.message).toMatch(/awaiting administrator approval/i)
  })

  test("enforces roles and allows admin superusers into waiter routes", async () => {
    const tenant = await createSignedInTenant({ roles: ["Waiter"] })
    const admin = await request(app)
      .get("/api/v1/admin/settings")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", tenant.cookie)
    expect(admin.status).toBe(403)

    const waiter = await request(app)
      .get("/api/v1/waiter/floor")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", tenant.cookie)
    expect(waiter.status).toBe(200)
  })

  test("requires same-origin evidence on mutations", async () => {
    const tenant = await createSignedInTenant()
    await createBranch(tenant.organizationId)

    const noOrigin = await request(app)
      .post("/api/v1/admin/tables")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", tenant.cookie)
      .send({ label: "T1", seats: 2 })
    expect(noOrigin.status).toBe(403)
    expect(noOrigin.body.error.code).toBe("FORBIDDEN")

    const withOrigin = await request(app)
      .post("/api/v1/admin/tables")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", tenant.cookie)
      .send({ label: "T1", seats: 2 })
    expect(withOrigin.status).toBe(201)
  })

  test("rejects a non-JSON content type on a JSON endpoint", async () => {
    const tenant = await createSignedInTenant()
    await createBranch(tenant.organizationId)

    const res = await request(app)
      .post("/api/v1/admin/tables")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", tenant.cookie)
      .set("Content-Type", "text/plain")
      .send("label=T1")
    expect(res.status).toBe(415)
    expect(res.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE")
  })

  test("prevents deactivating the last active Admin", async () => {
    const tenant = await createSignedInTenant()
    const member = await prisma.member.findUniqueOrThrow({
      where: {
        organizationId_userId: {
          organizationId: tenant.organizationId,
          userId: tenant.userId,
        },
      },
      select: { id: true },
    })

    const res = await request(app)
      .patch(`/api/v1/admin/members/${member.id}`)
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .set("Cookie", tenant.cookie)
      .send({ isActive: false })

    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe("STATE_CONFLICT")
  })

  test("staff signup creates an inactive member", async () => {
    const tenant = await createSignedInTenant()
    const res = await request(app)
      .post("/api/v1/auth/staff-signup")
      .set("Host", tenantHost(tenant.slug))
      .set("Origin", tenantOrigin(tenant.slug))
      .send({
        name: "New Waiter",
        email: "new-waiter@test.local",
        password: "password123",
        role: "Waiter",
      })

    expect(res.status).toBe(201)
    expect(res.body.data.isActive).toBe(false)

    const member = await prisma.member.findFirstOrThrow({
      where: {
        organizationId: tenant.organizationId,
        user: { email: "new-waiter@test.local" },
      },
      select: { isActive: true, roles: true },
    })
    expect(member.isActive).toBe(false)
    expect(member.roles).toEqual(["Waiter"])
  })

  test("force-signout clears the cookie and redirects to the tenant login", async () => {
    const tenant = await createSignedInTenant()
    const res = await request(app)
      .get("/api/auth/force-signout")
      .set("Host", tenantHost(tenant.slug))
      .set("Cookie", tenant.cookie)
      .set("Sec-Fetch-Site", "same-origin")
      .redirects(0)

    expect(res.status).toBe(302)
    expect(res.headers.location).toContain(`/login`)
    expect(res.headers.location).toContain("switch=1")
  })
})
