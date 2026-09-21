/**
 * @module offers
 * @path /api/offers/{offerId}/redemptions
 * @method POST
 * @summary Redeem an offer (manual apply / record a usage)
 *
 * @description
 *   Reserves a redemption. The offer is re-validated against the schema
 *   (status=active, window, max-redemptions, per-customer cap).
 *
 * @body {
 *   orderId?: string,
 *   customerId?: string,
 *   visitorId?: string,
 *   discountAmount: number
 * }
 *
 * @response 201 { success: true, data: OfferRedemptionDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError, ConflictError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ offerId: z.string().min(1) })

const bodySchema = z.object({
  orderId: z.string().optional(),
  customerId: z.string().optional(),
  visitorId: z.string().optional(),
  discountAmount: z.number().int().min(0),
})

export const POST = withApi(async (req, ctx) => {
  const { offerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const offer = await prisma.offer.findUnique({ where: { id: offerId } })
  if (!offer) throw new NotFoundError("Offer", offerId)
  if (offer.status !== "active") throw new ConflictError(`Offer is ${offer.status}`)

  const now = new Date()
  if (offer.startsAt && offer.startsAt > now) throw new ConflictError("Offer not yet active")
  if (offer.endsAt && offer.endsAt < now) throw new ConflictError("Offer has expired")

  if (offer.maxRedemptions) {
    const used = await prisma.offerRedemption.count({ where: { offerId, status: { in: ["reserved", "applied"] } } })
    if (used >= offer.maxRedemptions) throw new ConflictError("Offer redemption cap reached")
  }
  if (offer.perCustomerLimit && data.customerId) {
    const perCust = await prisma.offerRedemption.count({ where: { offerId, customerId: data.customerId, status: { in: ["reserved", "applied"] } } })
    if (perCust >= offer.perCustomerLimit) throw new ConflictError("Per-customer redemption cap reached")
  }

  const row = await prisma.offerRedemption.create({
    data: {
      offerId,
      orderId: data.orderId,
      customerId: data.customerId,
      visitorId: data.visitorId,
      discountAmount: data.discountAmount,
      status: "applied",
      appliedAt: now,
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

/**
 * @module offers
 * @path /api/offers/{offerId}/redemptions
 * @method GET
 * @summary List redemptions for an offer
 *
 * @since 2026-09-21
 */
export const GET = withApi(async (_req, ctx) => {
  const { offerId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.offerRedemption.findMany({
    where: { offerId },
    orderBy: { createdAt: "desc" },
  })
  return ok(rows.map(serialize))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["reservedAt", "appliedAt", "releasedAt", "reversedAt", "createdAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}