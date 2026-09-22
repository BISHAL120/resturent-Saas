/**
 * @module suppliers
 * @path /api/suppliers/{supplierId}
 * @method GET
 * @summary Get a supplier — tenant-scoped
 *
 * @description
 *   Suppliers are tenant-scoped via the purchase-order junction. We only
 *   return a supplier if at least one of its POs sits in a branch of the
 *   active org.
 *
 * @auth Better Auth session required.
 *
 * @response 200 { success: true, data: SupplierDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertSupplierInTenant,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ supplierId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { supplierId } = await parseParams(ctx, paramsSchema)
    await assertSupplierInTenant(ctx.tenant, prisma, supplierId)
    const row = await prisma.supplier.findUnique({ where: { id: supplierId } })
    if (!row) {
      throw new Error("Supplier not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module suppliers
 * @path /api/suppliers/{supplierId}
 * @method PATCH
 * @summary Update supplier — tenant-scoped
 *
 * @auth Better Auth session required; supplier must be referenced by at
 *       least one PO in a branch of the active organization.
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { supplierId } = await parseParams(ctx, paramsSchema)
    await assertSupplierInTenant(ctx.tenant, prisma, supplierId)
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const row = await prisma.supplier.update({ where: { id: supplierId }, data })
    return ok(serialize(row))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}