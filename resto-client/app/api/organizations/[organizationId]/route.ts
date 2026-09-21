/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method GET
 * @summary Get an organization by ID
 *
 * @response 200 { success: true, data: OrganizationDTO }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({
  organizationId: z.string().min(1),
})

export const GET = withApi(async (_req, ctx) => {
  const { organizationId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.organization.findUnique({ where: { id: organizationId } })
  if (!row) throw new NotFoundError("Organization", organizationId)
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})

/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method PATCH
 * @summary Update an organization
 *
 * @body { name?, slug?, legalName?, logoUrl?, primaryColor?, timezone?, defaultCurrency?, status? }
 *
 * @response 200 { success: true, data: OrganizationDTO }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  slug: z.string().min(1).max(80).optional(),
  legalName: z.string().max(300).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  primaryColor: z.string().max(20).nullable().optional(),
  timezone: z.string().max(80).optional(),
  defaultCurrency: z.string().length(3).optional(),
  status: z.enum(["active", "suspended"]).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { organizationId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const row = await prisma.organization.update({
    where: { id: organizationId },
    data,
  })
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})

/**
 * @module organizations
 * @path /api/organizations/{organizationId}
 * @method DELETE
 * @summary Soft-delete an organization
 *
 * @response 204 (no content)
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { organizationId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.organization.update({
    where: { id: organizationId },
    data: { deletedAt: new Date(), status: "suspended" },
  })
  return new Response(null, { status: 204 })
})
