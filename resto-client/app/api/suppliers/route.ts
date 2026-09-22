/**
 * @module suppliers
 * @path /api/suppliers
 * @method GET
 * @summary List suppliers referenced by this tenant — tenant-scoped
 *
 * @description
 *   The Supplier model has no `organizationId` or `branchId` of its own;
 *   suppliers are "owned" by an org via the purchase orders that reference
 *   them. We list every supplier that has at least one PO in a branch of
 *   the active org.
 *
 * @auth Better Auth session required.
 *
 * @response 200 { success: true, data: SupplierDTO[] }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)

    const tenantSuppliers = await prisma.purchaseOrder.findMany({
      where: { branchId: { in: tenantBranchIds } },
      select: { supplierId: true },
      distinct: ["supplierId"],
    })
    const supplierIds = tenantSuppliers.map((p) => p.supplierId)

    const rows = await prisma.supplier.findMany({
      where: { id: { in: supplierIds } },
      orderBy: { name: "asc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module suppliers
 * @path /api/suppliers
 * @method POST
 * @summary Create a supplier — tenant-scoped (membership required)
 *
 * @description
 *   A new supplier has no POs yet, so it cannot be asserted against a
 *   branch in the org via the existing PO junction. We require an
 *   authenticated membership in the active org so that no anonymous actor
 *   can write to the shared Supplier catalog.
 *
 * @auth Better Auth session required (any role in the active org).
 *
 * @body { name, contactName?, phone?, email?, address?, leadTimeDays?, paymentTerms? }
 *
 * @response 201 { success: true, data: SupplierDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

const bodySchema = z.object({
  name: z.string().min(1).max(120),
  contactName: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  address: z.string().max(500).optional(),
  leadTimeDays: z.number().int().min(0).optional(),
  paymentTerms: z.string().max(120).optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    // Touch ctx.tenant so we fail closed if any session resolution ever drifts.
    void ctx.tenant.organizationId
    const row = await prisma.supplier.create({ data: { ...data, status: "active" } })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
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