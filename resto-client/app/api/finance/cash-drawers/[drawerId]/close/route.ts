/**
 * @module finance
 * @path /api/finance/cash-drawers/{drawerId}/close
 * @method POST
 * @summary Close a cash drawer with a counted total (computes variance)
 *        — tenant-scoped
 *
 * @auth Better Auth session required; the drawer must belong to a branch
 *       in the active organization.
 *
 * @body { actualTotal: number, varianceReason?: string }
 *
 * @response 200 { success: true, data: { drawerId, status, expectedTotal, actualTotal, variance } }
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
  ConflictError,
  assertBranchChildInTenant,
} from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({ drawerId: z.string().min(1) })

const bodySchema = z.object({
  actualTotal: z.number().int().min(0),
  varianceReason: z.string().max(500).optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { drawerId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "cashDrawer",
      id: drawerId,
    })
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)

    const drawer = await prisma.cashDrawer.findUnique({ where: { id: drawerId } })
    if (!drawer) throw new Error("CashDrawer vanished mid-check") // unreachable
    if (drawer.status !== "open") throw new ConflictError(`Drawer is ${drawer.status}`)

    // Compute expected: opening float + sum of cash inflow from captured payments
    // in this window + cash movements. Simplified MVP: opening + cash payments.
    const cashIn = await prisma.payment.aggregate({
      where: {
        status: "captured",
        method: "cash",
        order: { branchId: drawer.branchId, placedAt: { gte: drawer.openedAt } },
      },
      _sum: { amount: true },
    })
    const expected = drawer.openingFloat + (cashIn._sum.amount ?? 0)
    const variance = data.actualTotal - expected

    const row = await prisma.cashDrawer.update({
      where: { id: drawerId },
      data: {
        status: "closed",
        closedAt: new Date(),
        expectedTotal: expected,
        actualTotal: data.actualTotal,
        variance,
        varianceReason: data.varianceReason,
      },
    })
    return ok(serialize(row))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["openedAt", "closedAt", "createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
