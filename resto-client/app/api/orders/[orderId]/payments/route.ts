/**
 * @module orders
 * @path /api/orders/{orderId}/payments
 * @method GET
 * @summary List payments for an order — tenant-scoped
 *
 * @auth Better Auth session required; the order must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: PaymentDTO[] }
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
    const rows = await prisma.payment.findMany({
      where: { orderId },
      orderBy: { createdAt: "desc" },
    })
    return ok(rows.map(serialize))
  }),
)

/**
 * @module orders
 * @path /api/orders/{orderId}/payments
 * @method POST
 * @summary Record a payment against an order — tenant-scoped
 *
 * @description
 *   Captures a payment record. When `status="captured"` is passed and the
 *   cumulative captured amount >= order.total, the order's `paymentStatus`
 *   transitions to `paid`.
 *
 * @body {
 *   method: "cash"|"card_online"|"card_manual"|"wallet"|"comp",
 *   amount: number,
 *   currency?: string,
 *   status?: "pending"|"authorized"|"captured"|"refunded"|"failed"|"cancelled",
 *   providerName?: string,
 *   providerRef?: string,
 *   idempotencyKey?: string
 * }
 *
 * @response 201 { success: true, data: PaymentDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const bodySchema = z.object({
  method: z.enum(["cash", "card_online", "card_manual", "wallet", "comp"]),
  amount: z.number().int().min(1),
  currency: z.string().length(3).default("USD"),
  status: z.enum(["pending", "authorized", "captured", "refunded", "failed", "cancelled"]).default("captured"),
  providerName: z.string().max(80).optional(),
  providerRef: z.string().max(200).optional(),
  idempotencyKey: z.string().min(8).max(120).optional(),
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

    if (data.idempotencyKey) {
      const existing = await prisma.payment.findUnique({ where: { idempotencyKey: data.idempotencyKey } })
      if (existing) return Response.json({ success: true, data: serialize(existing) }, { status: 201 })
    }

    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order) throw new Error("Order vanished mid-check") // unreachable after assert

    const now = new Date()
    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          orderId,
          method: data.method,
          amount: data.amount,
          currency: data.currency,
          status: data.status,
          providerName: data.providerName,
          providerRef: data.providerRef,
          idempotencyKey: data.idempotencyKey ?? null,
          capturedAt: data.status === "captured" ? now : null,
          authorizedAt: data.status === "authorized" || data.status === "captured" ? now : null,
        },
      })
      // Auto-flip order paymentStatus
      if (data.status === "captured") {
        const agg = await tx.payment.aggregate({
          where: { orderId, status: "captured" },
          _sum: { amount: true },
        })
        const captured = agg._sum.amount ?? 0
        if (captured >= order.total) {
          await tx.order.update({
            where: { id: orderId },
            data: { paymentStatus: "paid" },
          })
        } else if (captured > 0) {
          await tx.order.update({
            where: { id: orderId },
            data: { paymentStatus: "authorized" },
          })
        }
      }
      return p
    })

    return Response.json({ success: true, data: serialize(payment) }, { status: 201 })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "authorizedAt", "capturedAt", "failedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}
