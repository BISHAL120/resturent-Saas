/**
 * @module checkout
 * @path /api/checkout/price
 * @method POST
 * @summary Server-priced preview of a cart (does NOT create an order)
 *
 * @description
 *   Reads the cart, snapshots its items and modifiers, and returns the
 *   canonical price breakdown based on the branch's tax + service-charge
 *   policy. The same engine powers the actual `submit` endpoint, so the
 *   totals shown to the guest are guaranteed to match what the order
 *   persists.
 *
 * @body { cartId: string, tipMinor?: number, discountMinor?: number }
 *
 * @response 200 {
 *   success: true,
 *   data: {
 *     cartId,
 *     pricing: { subtotalMinor, modifierTotalMinor, itemTotalMinor,
 *                discountTotalMinor, taxableBaseMinor, taxTotalMinor,
 *                serviceChargeTotalMinor, tipTotalMinor,
 *                grandTotalMinor, currency },
 *     lineItems: Array<{ cartItemId, quantity, unitPrice, lineTotal, modifiers }>,
 *     branch: { id, name, currency, taxRateBps, serviceChargeBps }
 *   }
 * }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { priceCart } from "../../_shared/pricing"

const bodySchema = z.object({
  cartId: z.string().min(1),
  tipMinor: z.number().int().min(0).default(0),
  discountMinor: z.number().int().min(0).default(0),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const cart = await prisma.cart.findUnique({
    where: { id: data.cartId },
    include: {
      branch: { select: { id: true, name: true, currency: true, taxRateBps: true, serviceChargeBps: true } },
      items: { include: { modifiers: true } },
    },
  })
  if (!cart) throw new NotFoundError("Cart", data.cartId)
  if (cart.items.length === 0) throw new Error("Cart is empty")

  const lines = cart.items.map((it) => ({
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    modifiers: it.modifiers.map((m) => ({ priceDelta: m.priceDelta })),
  }))
  const pricing = priceCart(
    lines,
    {
      taxRateBps: cart.branch.taxRateBps,
      serviceChargeBps: cart.branch.serviceChargeBps,
      currency: cart.branch.currency,
    },
    data.discountMinor,
    data.tipMinor,
  )

  return ok({
    cartId: cart.id,
    pricing,
    lineItems: cart.items.map((it) => ({
      cartItemId: it.id,
      menuItemId: it.menuItemId,
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      modifiers: it.modifiers,
      lineSubtotal: it.unitPrice * it.quantity,
    })),
    branch: cart.branch,
  })
})