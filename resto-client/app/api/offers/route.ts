/**
 * @module offers
 * @path /api/offers
 * @method GET
 * @summary List offers (filter by branch / status)
 *
 * @query {string} [branchId]
 * @query {"draft"|"active"|"paused"|"expired"} [status]
 *
 * @response 200 { success: true, data: OfferDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  status: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.status) where.status = q.status
  const rows = await prisma.offer.findMany({
    where,
    include: { _count: { select: { rules: true, redemptions: true } } },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
  })
  return ok(rows.map(serialize))
})

/**
 * @module offers
 * @path /api/offers
 * @method POST
 * @summary Create a new offer (campaign / promo code)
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
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../_shared/errors"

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

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } })
  if (!branch) throw new NotFoundError("Branch", data.branchId)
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
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "startsAt", "endsAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}