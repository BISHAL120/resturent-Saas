/**
 * @module purchase-orders
 * @path /api/purchase-orders/{poId}
 * @method GET
 * @summary Get a purchase order with lines + receipts — tenant-scoped
 *
 * @auth Better Auth session required; the PO must belong to a branch in
 *       the active organization.
 *
 * @response 200 { success: true, data: PurchaseOrderDTO }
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
  assertBranchChildInTenant,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ poId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { poId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "purchaseOrder",
      id: poId,
    })
    const row = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: {
        lines: { include: { ingredient: true } },
        receipts: true,
      },
    })
    if (!row) {
      throw new Error("PurchaseOrder not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module purchase-orders
 * @path /api/purchase-orders/{poId}
 * @method PATCH
 * @summary Update a purchase order (status / expectedAt / notes) — tenant-scoped
 *
 * @auth Better Auth session required; the PO must belong to a branch in
 *       the active organization.
 *
 * @body {
 *   status?: "draft"|"sent"|"partially_received"|"received"|"cancelled",
 *   expectedAt?: string, receivedAt?: string, notes?: string
 * }
 *
 * @response 200 { success: true, data: PurchaseOrderDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const patchSchema = z.object({
  status: z.enum(["draft", "sent", "partially_received", "received", "cancelled"]).optional(),
  expectedAt: z.string().datetime().nullable().optional(),
  receivedAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { poId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "purchaseOrder",
      id: poId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)
    const updateData: Record<string, unknown> = { ...data }
    if (data.expectedAt !== undefined) updateData.expectedAt = data.expectedAt ? new Date(data.expectedAt) : null
    if (data.receivedAt !== undefined) updateData.receivedAt = data.receivedAt ? new Date(data.receivedAt) : null
    const row = await prisma.purchaseOrder.update({ where: { id: poId }, data: updateData })
    return ok(serialize(row))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "expectedAt", "receivedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}