/**
 * @module offers
 * @path /api/offers/{offerId}
 * @method GET
 * @summary Get a single offer with its rules and redemption count
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ offerId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { offerId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.offer.findUnique({
    where: { id: offerId },
    include: { rules: true, _count: { select: { redemptions: true } } },
  })
  if (!row) throw new NotFoundError("Offer", offerId)
  return ok(serialize(row))
})

/**
 * @module offers
 * @path /api/offers/{offerId}
 * @method PATCH
 * @summary Update an offer
 *
 * @body { name?, description?, status?, value?, minSpend?, startsAt?, endsAt?, ... }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(500).nullable().optional(),
  status: z.enum(["draft", "active", "paused", "expired"]).optional(),
  value: z.number().int().min(0).nullable().optional(),
  minSpend: z.number().int().min(0).nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  combinable: z.boolean().optional(),
  priority: z.number().int().min(0).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { offerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData: Record<string, unknown> = { ...data }
  if (data.startsAt !== undefined) updateData.startsAt = data.startsAt ? new Date(data.startsAt) : null
  if (data.endsAt !== undefined) updateData.endsAt = data.endsAt ? new Date(data.endsAt) : null
  const row = await prisma.offer.update({ where: { id: offerId }, data: updateData })
  return ok(serialize(row))
})

/**
 * @module offers
 * @path /api/offers/{offerId}
 * @method DELETE
 * @summary Soft-expire an offer
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { offerId } = await parseParams(ctx, paramsSchema)
  await prisma.offer.update({ where: { id: offerId }, data: { status: "expired" } })
  return new Response(null, { status: 204 })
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