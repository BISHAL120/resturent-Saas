/**
 * @module branches
 * @path /api/branches/{branchId}
 * @method GET
 * @summary Get a branch by ID (tenant-scoped)
 *
 * @auth Better Auth session required; the branch must belong to the active
 *       organization.
 *
 * @response 200 { success: true, data: BranchDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  NotFoundError,
  assertBranchInTenant,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ branchId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const row = await prisma.branch.findUnique({ where: { id: branchId } })
    if (!row) throw new NotFoundError("Branch", branchId)
    return ok(serializeBranch(row))
  }),
)

/**
 * @module branches
 * @path /api/branches/{branchId}
 * @method PATCH
 * @summary Update a branch (tenant-scoped)
 *
 * @body { name?, slug?, address?, phone?, timezone?, currency?, taxRateBps?, serviceChargeBps?, openStatus?, status? }
 *
 * @response 200 { success: true, data: BranchDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  slug: z.string().min(1).max(80).optional(),
  address: z.string().max(400).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  region: z.string().max(120).nullable().optional(),
  country: z.string().length(2).nullable().optional(),
  postalCode: z.string().max(40).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  timezone: z.string().max(80).optional(),
  currency: z.string().length(3).optional(),
  taxRateBps: z.number().int().min(0).max(10_000).optional(),
  serviceChargeBps: z.number().int().min(0).max(10_000).optional(),
  openStatus: z.enum(["open", "closing_soon", "closed"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const row = await prisma.branch.update({ where: { id: branchId }, data })
    return ok(serializeBranch(row))
  }),
)

/**
 * @module branches
 * @path /api/branches/{branchId}
 * @method DELETE
 * @summary Soft-delete a branch (tenant-scoped, owner-only)
 *
 * @response 204 (no content)
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { branchId } = await parseParams(ctx, paramsSchema)
    await assertBranchInTenant(ctx.tenant, branchId, prisma)
    await prisma.branch.update({
      where: { id: branchId },
      data: { deletedAt: new Date(), status: "suspended" },
    })
    return new Response(null, { status: 204 })
  }),
)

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
