/**
 * @module menu-items
 * @path /api/menu/items/{itemId}/availability
 * @method GET
 * @summary Get the current availability (sold-out state) for a menu item
 *
 * @response 200 { success: true, data: { itemId, isSoldOut, inStock } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"
import { writeAudit } from "../../../../_shared/audit"
import { readActor } from "../../../../_shared/identity"

const paramsSchema = z.object({ itemId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.menuItem.findUnique({
    where: { id: itemId },
    select: { id: true, isSoldOut: true },
  })
  if (!row) throw new NotFoundError("MenuItem", itemId)
  return ok({ itemId: row.id, isSoldOut: row.isSoldOut, inStock: !row.isSoldOut })
})

/**
 * @module menu-items
 * @path /api/menu/items/{itemId}/availability
 * @method PUT
 * @summary Toggle a menu item's availability (sold-out switch)
 *
 * @body { inStock: boolean, reason?: string, expiresAt?: string }
 *
 * @response 200 { success: true, data: { itemId, inStock, reason, expiresAt } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  inStock: z.boolean(),
  reason: z.string().max(200).optional(),
  expiresAt: z.string().datetime().optional(),
})

export const PUT = withApi(async (req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const updated = await prisma.menuItem.update({
    where: { id: itemId },
    data: {
      isSoldOut: !data.inStock,
    },
  })

  await writeAudit(prisma, readActor(req), {
    action: "menu.availability_toggle",
    entityType: "MenuItem",
    entityId: itemId,
    after: { inStock: data.inStock, reason: data.reason },
    reason: data.reason,
  })

  return ok({
    itemId,
    inStock: data.inStock,
    reason: data.reason ?? null,
    expiresAt: data.expiresAt ?? null,
    isSoldOut: updated.isSoldOut,
  })
})