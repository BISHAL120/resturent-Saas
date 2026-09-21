/**
 * @module checkout
 * @path /api/checkout/submit
 * @method POST
 * @summary Atomically create an order from a cart (idempotent)
 *
 * @description
 *   - Validates the cart is `open` and non-empty
 *   - Reads branch tax/service policy and snapshots each line
 *   - Creates Order + OrderItems + OrderItemModifiers + OrderTransition("draft→submitted") in one transaction
 *   - Marks the cart as `submitted`
 *   - Returns the full Order with line items
 *
 *   Idempotency: when `idempotencyKey` is supplied, if an Order with that key
 *   already exists, the existing one is returned (no double-charge risk).
 *
 * @body {
 *   cartId: string,
 *   idempotencyKey?: string,
 *   customerId?: string,
 *   tableId?: string,
 *   tableLabel?: string,
 *   guestCount?: number,
 *   notes?: string
 * }
 *
 * @response 201 { success: true, data: OrderDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError, ConflictError } from "../../_shared"
import { priceCart, publicOrderRef } from "../../_shared/pricing"
import { writeAudit } from "../../_shared/audit"
import { readActor } from "../../_shared/identity"

const bodySchema = z.object({
  cartId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(120).optional(),
  customerId: z.string().optional(),
  tableId: z.string().optional(),
  tableLabel: z.string().max(40).optional(),
  guestCount: z.number().int().min(1).max(50).optional(),
  notes: z.string().max(500).optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  // Idempotency short-circuit
  if (data.idempotencyKey) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey: data.idempotencyKey } })
    if (existing) return ok(await loadOrder(existing.id))
  }

  const cart = await prisma.cart.findUnique({
    where: { id: data.cartId },
    include: {
      branch: { select: { id: true, currency: true, taxRateBps: true, serviceChargeBps: true } },
      items: { include: { modifiers: true } },
    },
  })
  if (!cart) throw new NotFoundError("Cart", data.cartId)
  if (cart.status !== "open") throw new ConflictError(`Cart is ${cart.status}`)
  if (cart.items.length === 0) throw new ConflictError("Cart is empty")

  const lines = cart.items.map((it) => ({
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    modifiers: it.modifiers.map((m) => ({ priceDelta: m.priceDelta })),
  }))
  const breakdown = priceCart(lines, {
    taxRateBps: cart.branch.taxRateBps,
    serviceChargeBps: cart.branch.serviceChargeBps,
    currency: cart.branch.currency,
  })

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        publicReference: publicOrderRef(),
        branchId: cart.branchId,
        visitId: cart.visitId,
        tableSessionId: cart.tableSessionId,
        customerId: data.customerId ?? cart.customerId,
        cartId: cart.id,
        orderingMode: cart.orderingMode,
        tableId: data.tableId,
        tableLabel: data.tableLabel,
        guestCount: data.guestCount,
        notes: data.notes,
        status: "submitted",
        paymentStatus: "unpaid",
        subtotal: breakdown.subtotalMinor,
        discountTotal: breakdown.discountTotalMinor,
        taxTotal: breakdown.taxTotalMinor,
        serviceChargeTotal: breakdown.serviceChargeTotalMinor,
        tipTotal: breakdown.tipTotalMinor,
        total: breakdown.grandTotalMinor,
        currency: breakdown.currency,
        idempotencyKey: data.idempotencyKey ?? null,
        items: {
          create: cart.items.map((it) => {
            const lineSubtotal = it.unitPrice * it.quantity
            const lineTax = 0 // per-line tax-by-category not implemented in MVP
            return {
              menuItemId: it.menuItemId,
              name: it.name,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              lineSubtotal,
              lineTax,
              lineTotal: lineSubtotal,
              notes: it.notes ?? null,
              station: "kitchen",
              modifiers: {
                create: it.modifiers.map((m) => ({
                  modifierOptionId: m.modifierOptionId,
                  name: m.name,
                  priceDelta: m.priceDelta,
                })),
              },
            }
          }),
        },
      },
    })
    await tx.orderTransition.create({
      data: {
        orderId: created.id,
        fromStatus: null,
        toStatus: "submitted",
        actorType: "visitor",
        actorId: readActor(req).visitorId ?? null,
        reason: data.notes ?? null,
      },
    })
    await tx.cart.update({
      where: { id: cart.id },
      data: { status: "submitted" },
    })
    return created
  })

  await writeAudit(prisma, readActor(req), {
    action: "order.create",
    entityType: "Order",
    entityId: order.id,
    after: { total: order.total, status: order.status },
  })

  return Response.json({ success: true, data: await loadOrder(order.id) }, { status: 201 })
})

async function loadOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: { include: { modifiers: true } },
      branch: { select: { id: true, name: true, currency: true } },
    },
  })
  return serializeOrder(order)
}

function serializeOrder(order: unknown) {
  const o = order as Record<string, unknown>
  const copy = { ...o }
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