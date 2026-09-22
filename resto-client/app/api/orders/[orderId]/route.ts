/**
 * @module orders
 * @path /api/orders/{orderId}
 * @method GET
 * @summary Get a full order with items, modifiers, payments, and transition history
 *
 * @auth Better Auth session required; the order must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: OrderDTO }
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

const paramsSchema = z.object({ orderId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { orderId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "order",
      id: orderId,
    })
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { modifiers: true } },
        branch: { select: { id: true, name: true, currency: true, taxRateBps: true, serviceChargeBps: true } },
        payments: true,
        transitions: { orderBy: { createdAt: "asc" } },
      },
    })
    if (!order) throw new Error("Order vanished mid-check") // unreachable
    return ok(serialize(order))
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy: Record<string, unknown> = { ...r }
  for (const key of ["createdAt", "updatedAt", "placedAt", "completedAt", "cancelledAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  if (Array.isArray(copy.items)) {
    copy.items = (copy.items as Array<Record<string, unknown>>).map(serializeItem)
  }
  if (Array.isArray(copy.payments)) {
    copy.payments = (copy.payments as Array<Record<string, unknown>>).map((p) => {
      const c = { ...p }
      for (const k of ["createdAt", "updatedAt", "authorizedAt", "capturedAt", "failedAt"]) {
        const v = c[k]
        if (v instanceof Date) c[k] = v.toISOString()
        if (v === null) c[k] = null
      }
      return c
    })
  }
  if (Array.isArray(copy.transitions)) {
    copy.transitions = (copy.transitions as Array<Record<string, unknown>>).map((t) => {
      const c = { ...t }
      if (c.createdAt instanceof Date) c.createdAt = c.createdAt.toISOString()
      return c
    })
  }
  return copy
}

function serializeItem(it: Record<string, unknown>) {
  const copy = { ...it }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}