/**
 * @module carts
 * @path /api/carts/{cartId}/items/{itemId}
 * @method PATCH
 * @summary Update cart item quantity / notes / special-instructions
 *
 * @body { quantity?, notes?, specialInstructions? }
 *
 * @response 200 { success: true, data: CartItemDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({
  cartId: z.string().min(1),
  itemId: z.string().min(1),
})

const patchSchema = z.object({
  quantity: z.number().int().min(0).max(99).optional(),
  notes: z.string().max(500).nullable().optional(),
  specialInstructions: z.string().max(500).nullable().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { cartId, itemId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const existing = await prisma.cartItem.findUnique({ where: { id: itemId } })
  if (!existing || existing.cartId !== cartId) {
    throw new NotFoundError("CartItem", itemId)
  }
  const row = await prisma.cartItem.update({ where: { id: itemId }, data })
  return ok(serialize(row))
})

/**
 * @module carts
 * @path /api/carts/{cartId}/items/{itemId}
 * @method DELETE
 * @summary Remove an item from a cart
 *
 * @response 204 No Content
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { cartId, itemId } = await parseParams(ctx, paramsSchema)
  const existing = await prisma.cartItem.findUnique({ where: { id: itemId } })
  if (!existing || existing.cartId !== cartId) {
    throw new NotFoundError("CartItem", itemId)
  }
  await prisma.cartItem.delete({ where: { id: itemId } })
  return new Response(null, { status: 204 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}