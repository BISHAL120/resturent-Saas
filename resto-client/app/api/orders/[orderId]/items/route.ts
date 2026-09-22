/**
 * @module orders
 * @path /api/orders/{orderId}/items
 * @method GET
 * @summary List the line items on an order (with modifiers) — tenant-scoped
 *
 * @auth Better Auth session required; the order must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: OrderItemDTO[] }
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
} from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ orderId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { orderId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "order",
      id: orderId,
    })
    const rows = await prisma.orderItem.findMany({
      where: { orderId },
      include: { modifiers: true },
      orderBy: { createdAt: "asc" },
    })
    return ok(rows.map(serialize))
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
