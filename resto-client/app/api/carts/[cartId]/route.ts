/**
 * @module carts
 * @path /api/carts/{cartId}
 * @method GET
 * @summary Get a cart with its items, modifiers, and computed totals
 *
 * @response 200 {
 *   success: true,
 *   data: {
 *     ...CartDTO,
 *     items: CartItemDTO[],
 *     totals: { subtotalMinor, modifierTotalMinor, itemCount }
 *   }
 * }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ cartId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { cartId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: { include: { modifiers: true } },
      branch: { select: { id: true, name: true, currency: true, taxRateBps: true, serviceChargeBps: true } },
    },
  })
  if (!row) throw new NotFoundError("Cart", cartId)

  let subtotalMinor = 0
  let modifierTotalMinor = 0
  let itemCount = 0
  for (const it of row.items) {
    subtotalMinor += it.unitPrice * it.quantity
    itemCount += it.quantity
    for (const m of it.modifiers) modifierTotalMinor += m.priceDelta * it.quantity
  }

  return ok({
    ...serialize(row),
    items: row.items.map(serializeItem),
    totals: {
      subtotalMinor,
      modifierTotalMinor,
      itemTotalMinor: subtotalMinor + modifierTotalMinor,
      itemCount,
    },
  })
})

/**
 * @module carts
 * @path /api/carts/{cartId}
 * @method PATCH
 * @summary Update mutable cart metadata (mode, customer, expiry, status)
 *
 * @body { orderingMode?, customerId?, tableSessionId?, visitId?, expiresAt?, status? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  orderingMode: z.enum(["dine_in", "pickup", "delivery"]).optional(),
  customerId: z.string().nullable().optional(),
  tableSessionId: z.string().nullable().optional(),
  visitId: z.string().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  status: z.enum(["open", "submitted", "abandoned", "expired"]).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { cartId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const updateData: Record<string, unknown> = { ...data }
  if (data.expiresAt !== undefined) {
    updateData.expiresAt = data.expiresAt ? new Date(data.expiresAt) : null
  }
  const row = await prisma.cart.update({ where: { id: cartId }, data: updateData })
  return ok(serialize(row))
})

/**
 * @module carts
 * @path /api/carts/{cartId}
 * @method DELETE
 * @summary Soft-close a cart by setting status=abandoned
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { cartId } = await parseParams(ctx, paramsSchema)
  await prisma.cart.update({ where: { id: cartId }, data: { status: "abandoned" } })
  return new Response(null, { status: 204 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "expiresAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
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