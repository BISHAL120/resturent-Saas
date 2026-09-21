/**
 * @module organizations
 * @path /api/organizations
 * @method GET
 * @summary List organizations the current user is a member of
 *
 * Migrated to `withTenant` as the canonical example for the rest of the
 * backend. Returns ONLY the organizations the caller's session is a
 * member of — no cross-tenant leakage.
 *
 * @auth Better Auth session required.
 *
 * @query {number} [limit=20] - max 100
 * @query {string} [cursor]
 * @query {string} [status] - active|suspended
 *
 * @response 200 { success: true, data: { items: OrganizationDTO[], nextCursor: string|null } }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

import {
  ConflictError,
  ok,
  parseJson,
  parseQuery,
  withApi,
  withTenant,
} from "../_shared"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

const querySchema = paginationSchema.extend({
  status: z.enum(["active", "suspended"]).optional(),
})

const OrganizationDTO = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  legalName: z.string().nullable(),
  logoUrl: z.string().nullable(),
  primaryColor: z.string().nullable(),
  timezone: z.string(),
  defaultCurrency: z.string(),
  status: z.string(),
  role: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)

    // List ONLY organizations the caller is a member of.
    const memberships = await prisma.member.findMany({
      where: { userId: ctx.tenant.userId },
      select: {
        organizationId: true,
        role: true,
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            legalName: true,
            logoUrl: true,
            primaryColor: true,
            timezone: true,
            defaultCurrency: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      take: q.limit + 1,
      ...(q.cursor ? { skip: 1, cursor: { id: q.cursor } } : {}),
      orderBy: { createdAt: "desc" },
    })

    const rows = memberships
      .map((m) => ({ ...m.organization, role: m.role }))
      .filter((o) => (q.status ? o.status === q.status : true))
      .slice(0, q.limit)

    const items = rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }))

    return ok({
      items: items.map((i) => OrganizationDTO.parse(i)),
      nextCursor: buildNextCursor(rows as unknown as Array<{ id: string }>, q.limit),
    })
  }),
)

/**
 * @module organizations
 * @path /api/organizations
 * @method POST
 * @summary Create a new organization (caller becomes the owner)
 *
 * For self-serve signup of additional orgs from an existing user. The
 * tenant-scoped signup flow is `POST /api/signup/organization` (which
 * also bootstraps the first branch). This endpoint is for adding more
 * orgs once already authenticated.
 *
 * @auth Better Auth session required.
 *
 * @body { name: string, slug: string, legalName?: string, logoUrl?: string,
 *         primaryColor?: string, timezone?: string, defaultCurrency?: string }
 *
 * @response 201 { success: true, data: OrganizationDTO }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  name: z.string().min(1).max(200),
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "slug must be lowercase alphanumeric + dashes"),
  legalName: z.string().max(300).optional(),
  logoUrl: z.string().url().optional(),
  primaryColor: z.string().max(20).optional(),
  timezone: z.string().max(80).default("UTC"),
  defaultCurrency: z.string().length(3).default("USD"),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await parseJson(req, bodySchema)

    const existing = await prisma.organization.findUnique({
      where: { slug: body.slug },
    })
    if (existing) throw new ConflictError("slug already in use")

    // Create Better Auth org + matching app org in one transaction.
    const created = await prisma.$transaction(async (tx) => {
      const baOrg = await auth.api.createOrganization({
        body: {
          name: body.name,
          slug: body.slug,
          metadata: {
            timezone: body.timezone,
            defaultCurrency: body.defaultCurrency,
          },
        },
        headers: req.headers,
      })

      const appOrg = await tx.organization.create({
        data: {
          id: baOrg.id,
          name: body.name,
          slug: body.slug,
          timezone: body.timezone,
          defaultCurrency: body.defaultCurrency,
        },
      })

      // Wire up the membership as owner.
      await tx.member.create({
        data: {
          id: `${ctx.tenant.userId}_${appOrg.id}`,
          organizationId: appOrg.id,
          userId: ctx.tenant.userId,
          role: "owner",
        },
      })

      return appOrg
    })

    return ok(
      {
        ...created,
        role: "owner",
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
      { status: 201 },
    )
  }),
)
