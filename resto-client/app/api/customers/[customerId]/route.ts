/**
 * @module customers
 * @path /api/customers/{customerId}
 * @method GET
 * @summary Get a customer with full timeline (orders, reviews, identity links)
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ customerId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      contacts: true,
      preferences: true,
      orders: { select: { id: true, publicReference: true, status: true, total: true, placedAt: true }, orderBy: { placedAt: "desc" }, take: 20 },
      reviews: { select: { id: true, rating: true, body: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 20 },
      loyalty: true,
      identityLinks: true,
    },
  })
  if (!row) throw new NotFoundError("Customer", customerId)
  return ok(serialize(row))
})

/**
 * @module customers
 * @path /api/customers/{customerId}
 * @method PATCH
 * @summary Update a customer
 *
 * @body { displayName?, phone?, email?, birthday?, language?, consent?, tags?, notes?, status? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  displayName: z.string().min(1).max(200).optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  birthday: z.string().datetime().nullable().optional(),
  language: z.string().max(20).nullable().optional(),
  consent: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(2000).nullable().optional(),
  status: z.enum(["active", "merged", "deleted"]).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData = { ...data }
  if (data.birthday !== undefined) {
    ;(updateData as Record<string, unknown>).birthday = data.birthday ? new Date(data.birthday) : null
  }
  const row = await prisma.customer.update({
    where: { id: customerId },
    data: updateData as never,
  })
  return ok(serialize(row))
})

/**
 * @module customers
 * @path /api/customers/{customerId}
 * @method DELETE
 * @summary Soft-delete a customer
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  await prisma.customer.update({
    where: { id: customerId },
    data: { deletedAt: new Date(), status: "deleted" },
  })
  return new Response(null, { status: 204 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "birthday"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}
