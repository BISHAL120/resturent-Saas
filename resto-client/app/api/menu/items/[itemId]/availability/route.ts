/**
 * @module menu-items
 * @path /api/menu/items/{itemId}/availability
 * @method GET
 * @summary Get the current availability (sold-out state) for a menu item
 *        — public storefront method
 *
 * NOTE: This GET stays public. The storefront polls this for live
 * "sold out" state on the menu page. PATCH/PUT is staff-only.
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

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
 * @summary Toggle a menu item's availability (sold-out switch) — staff only
 *
 * @auth Better Auth session required; the menu item must belong to a menu
 *       whose branch is in the active organization.
 *
 * @body { inStock: boolean, reason?: string, expiresAt?: string }
 *
 * @response 200 { success: true, data: { itemId, inStock, reason, expiresAt } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import {
  withTenant,
  assertMenuItemInTenant,
} from "../../../../_shared"
import { writeAudit } from "../../../../_shared/audit"
import { readActor } from "../../../../_shared/identity"

const bodySchema = z.object({
  inStock: z.boolean(),
  reason: z.string().max(200).optional(),
  expiresAt: z.string().datetime().optional(),
})

export const PUT = withApi(
  withTenant(async (req, ctx) => {
    const { itemId } = await parseParams(ctx, paramsSchema)
    await assertMenuItemInTenant(ctx.tenant, prisma, itemId)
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
  }),
)
