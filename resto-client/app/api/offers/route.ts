/**
 * @module offers
 * @path /api/offers
 * @method GET
 * @summary List offers (filter by branch / status) — tenant-scoped
 *
 * @auth Better Auth session required; if `branchId` is supplied it must be
 *       in the active organization. Without `branchId`, returns offers from
 *       every branch in the org.
 *
 * @query {string} [branchId]
 * @query {"draft"|"active"|"paused"|"expired"} [status]
 *
 * @response 200 { success: true, data: OfferDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)
    const where: Record<string, unknown> = {
      branchId: q.branchId && tenantBranchIds.includes(q.branchId)
        ? q.branchId
        : { in: tenantBranchIds },
    }
    if (q.status) where.status = q.status
    const rows = await prisma.offer.findMany({
      where,
      include: { _count: { select: { rules: true, redemptions: true } } },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module offers
 * @path /api/offers
 * @method POST
 * @summary Create a new offer (campaign / promo code) — tenant-scoped
 *
 * @auth Better Auth session required; the branchId must belong to the
 *       active organization.
 *
 * @body {
 *   branchId, code?, name, description?,
 *   type: "fixed_amount"|"percentage"|"item_reward"|"bundle"|"first_visit"|"birthday",
 *   valueType?: "amount"|"percent",
 *   value?: number,
 *   minSpend?: number,
 *   applicableMode?: "dine_in"|"pickup"|"delivery"|"all",
 *   maxRedemptions?, perCustomerLimit?, perDayLimit?,
 *   startsAt?, endsAt?, combinable?, priority?, status?
 * }
 *
 * @response 201 { success: true, data: OfferDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { ConflictError } from "../_shared/errors"
import { assertBranchInTenant } from "../_shared/tenant-assert"

const bodySchema = z.object({
  branchId: z.string().min(1),
  code: z.string().max(40).optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  type: z.enum(["fixed_amount", "percentage", "item_reward", "bundle", "first_visit", "birthday"]),
  valueType: z.enum(["amount", "percent"]).optional(),
  value: z.number().int().min(0).optional(),
  minSpend: z.number().int().min(0).optional(),
  applicableMode: z.enum(["dine_in", "pickup", "delivery", "all"]).default("all"),
  maxRedemptions: z.number().int().min(1).optional(),
  perCustomerLimit: z.number().int().min(1).optional(),
  perDayLimit: z.number().int().min(1).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  combinable: z.boolean().default(false),
  priority: z.number().int().min(0).default(0),
  status: z.enum(["draft", "active", "paused", "expired"]).default("active"),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    await assertBranchInTenant(ctx.tenant, data.branchId, prisma)
    try {
      const row = await prisma.offer.create({
        data: {
          ...data,
          startsAt: data.startsAt ? new Date(data.startsAt) : null,
          endsAt: data.endsAt ? new Date(data.endsAt) : null,
        },
      })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    } catch {
      throw new ConflictError("Offer code already exists")
    }
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "startsAt", "endsAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}