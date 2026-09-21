/**
 * @module carts
 * @path /api/carts/{cartId}/items
 * @method GET
 * @summary List items in a cart, with modifier snapshots
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ cartId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { cartId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.cartItem.findMany({
    where: { cartId },
    include: { modifiers: true },
    orderBy: { createdAt: "asc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module carts
 * @path /api/carts/{cartId}/items
 * @method POST
 * @summary Add a menu item to the cart with optional modifier snapshots
 *
 * @description
 *   unitPrice and item name are snapshotted from the MenuItem at the moment
 *   of add. server-side validation rejects:
 *     - items whose menuItemId does not exist
 *     - sold-out items
 *     - items belonging to a non-visible menu
 *
 * @body {
 *   menuItemId: string,
 *   quantity?: number,
 *   notes?: string,
 *   specialInstructions?: string,
 *   modifiers?: Array<{ modifierOptionId: string, name: string, priceDelta: number }>
 * }
 *
 * @response 201 { success: true, data: CartItemDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError, ConflictError } from "../../../_shared/errors"

const modifierInput = z.object({
  modifierOptionId: z.string().min(1),
  name: z.string().min(1),
  priceDelta: z.number().int().default(0),
})

const bodySchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(500).optional(),
  specialInstructions: z.string().max(500).optional(),
  modifiers: z.array(modifierInput).default([]),
})

export const POST = withApi(async (req, ctx) => {
  const { cartId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const cart = await prisma.cart.findUnique({ where: { id: cartId } })
  if (!cart) throw new NotFoundError("Cart", cartId)
  if (cart.status !== "open") throw new ConflictError(`Cart is ${cart.status}`)

  const item = await prisma.menuItem.findUnique({
    where: { id: data.menuItemId },
    select: { id: true, name: true, basePrice: true, isSoldOut: true, visibility: true },
  })
  if (!item) throw new NotFoundError("MenuItem", data.menuItemId)
  if (item.isSoldOut) throw new ConflictError("Menu item is sold out")
  if (item.visibility !== "visible") throw new ConflictError("Menu item is not visible")

  const row = await prisma.cartItem.create({
    data: {
      cartId,
      menuItemId: item.id,
      name: item.name,
      quantity: data.quantity,
      unitPrice: item.basePrice,
      notes: data.notes,
      specialInstructions: data.specialInstructions,
      modifiers: { create: data.modifiers },
    },
    include: { modifiers: true },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}