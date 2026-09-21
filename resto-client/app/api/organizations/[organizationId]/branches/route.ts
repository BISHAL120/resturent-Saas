/**
 * @module branches
 * @path /api/organizations/{organizationId}/branches
 * @method GET
 * @summary List branches for an organization
 *
 * @response 200 { success: true, data: { items: BranchDTO[], nextCursor: string|null } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ organizationId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  status: z.enum(["active", "suspended"]).optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { organizationId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const org = await prisma.organization.findUnique({ where: { id: organizationId } })
  if (!org) throw new NotFoundError("Organization", organizationId)

  const where = { organizationId, ...(q.status ? { status: q.status } : {}) }
  const rows = await prisma.branch.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { createdAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serializeBranch),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module branches
 * @path /api/organizations/{organizationId}/branches
 * @method POST
 * @summary Create a branch under an organization
 *
 * @body { name: string, slug: string, address?, city?, region?, country?, postalCode?,
 *         latitude?, longitude?, phone?, email?, timezone?, currency?,
 *         taxRateBps?, serviceChargeBps? }
 *
 * @response 201 { success: true, data: BranchDTO }
 * @response 400 { success: false, error: { code: "VALIDATION_ERROR" } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/),
  address: z.string().max(400).optional(),
  city: z.string().max(120).optional(),
  region: z.string().max(120).optional(),
  country: z.string().length(2).optional(),
  postalCode: z.string().max(40).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  timezone: z.string().max(80).default("UTC"),
  currency: z.string().length(3).default("USD"),
  taxRateBps: z.number().int().min(0).max(10_000).default(0),
  serviceChargeBps: z.number().int().min(0).max(10_000).default(0),
})

export const POST = withApi(async (req, ctx) => {
  const { organizationId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.branch.create({
    data: { ...data, organizationId },
  })
  return Response.json({ success: true, data: serializeBranch(row) }, { status: 201 })
})

function serializeBranch(r: {
  id: string
  organizationId: string
  name: string
  slug: string
  address: string | null
  city: string | null
  region: string | null
  country: string | null
  postalCode: string | null
  latitude: number | null
  longitude: number | null
  phone: string | null
  email: string | null
  timezone: string
  currency: string
  taxRateBps: number
  serviceChargeBps: number
  openStatus: string
  status: string
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}
