/**
 * @module orders
 * @path /api/orders/{orderId}/transitions
 * @method GET
 * @summary List state transitions for an order (history) — tenant-scoped
 *
 * @auth Better Auth session required; the order must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: OrderTransitionDTO[] }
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
    const rows = await prisma.orderTransition.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
    })
    return ok(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })))
  }),
)

/**
 * @module orders
 * @path /api/orders/{orderId}/transitions
 * @method POST
 * @summary Move an order from its current status to a valid next status
 *        — tenant-scoped (staff only)
 *
 * @description
 *   Validates the transition against the order state machine.
 *   Records the transition for audit and returns the updated order.
 *
 * @body {
 *   toStatus: "draft"|"submitted"|"accepted"|"preparing"|"ready"|"served"|"completed"|"cancelled"|"rejected",
 *   actorType?: "staff"|"system"|"customer"|"visitor",
 *   reason?: string,
 *   metadata?: object
 * }
 *
 * @response 200 { success: true, data: OrderDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import {
  ORDER_STATES,
  canTransition,
  type OrderStatus,
} from "../../../_shared/order-state"
import { writeAudit } from "../../../_shared/audit"
import { readActor } from "../../../_shared/identity"
import type { Prisma } from "@prisma/client"

const bodySchema = z.object({
  toStatus: z.enum(ORDER_STATES),
  actorType: z.enum(["staff", "system", "customer", "visitor"]).default("staff"),
  reason: z.string().max(500).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { orderId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "order",
      id: orderId,
    })
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order) throw new Error("Order vanished mid-check") // unreachable after assert

    const fromStatus = order.status as OrderStatus
    if (!canTransition(fromStatus, data.toStatus)) {
      throw new Error(`Illegal transition: ${fromStatus} → ${data.toStatus}`)
    }

    const updateData: Prisma.OrderUpdateInput = { status: data.toStatus }
    if (data.toStatus === "completed") updateData.completedAt = new Date()
    if (data.toStatus === "cancelled") {
      updateData.cancelledAt = new Date()
      updateData.cancelReason = data.reason ?? null
    }

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({ where: { id: orderId }, data: updateData })
      await tx.orderTransition.create({
        data: {
          orderId,
          fromStatus,
          toStatus: data.toStatus,
          actorType: data.actorType,
          actorId:
            readActor(req).employeeId ??
            readActor(req).customerId ??
            readActor(req).visitorId ??
            null,
          reason: data.reason ?? null,
          metadata: (data.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      })
      return o
    })

    await writeAudit(prisma, readActor(req), {
      action: `order.transition.${data.toStatus}`,
      entityType: "Order",
      entityId: orderId,
      before: { status: fromStatus },
      after: { status: updated.status },
      reason: data.reason,
    })

    // Return full DTO
    const fresh = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { include: { modifiers: true } } },
    })
    return ok(fresh ? serialize(fresh) : null)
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
    copy.items = (copy.items as Array<Record<string, unknown>>).map((it) => {
      const c = { ...it }
      for (const k of ["createdAt", "updatedAt"]) {
        const v = c[k]
        if (v instanceof Date) c[k] = v.toISOString()
      }
      return c
    })
  }
  return copy
}
