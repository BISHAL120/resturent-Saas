/**
 * @module suppliers
 * @path /api/suppliers/{supplierId}
 * @method GET
 * @summary Get a supplier
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ supplierId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { supplierId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.supplier.findUnique({ where: { id: supplierId } })
  if (!row) throw new NotFoundError("Supplier", supplierId)
  return ok(serialize(row))
})

/**
 * @module suppliers
 * @path /api/suppliers/{supplierId}
 * @method PATCH
 * @summary Update supplier
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  contactName: z.string().max(120).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  leadTimeDays: z.number().int().min(0).nullable().optional(),
  paymentTerms: z.string().max(120).nullable().optional(),
  status: z.string().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { supplierId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const row = await prisma.supplier.update({ where: { id: supplierId }, data })
  return ok(serialize(row))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}