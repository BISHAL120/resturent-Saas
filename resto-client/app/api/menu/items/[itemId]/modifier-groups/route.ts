/**
 * @module menu
 * @path /api/menu/items/{itemId}/modifier-groups
 * @method GET
 * @summary List modifier groups attached to a menu item (with options)
 *        — public storefront method
 *
 * NOTE: This GET stays public so the storefront can render option chips.
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({ itemId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.itemModifierGroup.findMany({
    where: { menuItemId: itemId },
    include: { modifierGroup: { include: { options: true } } },
    orderBy: { position: "asc" },
  })
  return ok(rows)
})

/**
 * @module menu
 * @path /api/menu/items/{itemId}/modifier-groups
 * @method POST
 * @summary Attach a modifier group to a menu item — staff only
 *
 * @auth Better Auth session required; the menu item must belong to a menu
 *       whose branch is in the active organization.
 *
 * @body { modifierGroupId: string, position?: number }
 *
 * @response 201 { success: true, data: ItemModifierGroupDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import {
  withTenant,
  assertMenuItemInTenant,
} from "../../../../_shared"

const bodySchema = z.object({
  modifierGroupId: z.string().min(1),
  position: z.number().int().min(0).default(0),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { itemId } = await parseParams(ctx, paramsSchema)
    await assertMenuItemInTenant(ctx.tenant, prisma, itemId)
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    try {
      const row = await prisma.itemModifierGroup.create({
        data: {
          menuItemId: itemId,
          modifierGroupId: data.modifierGroupId,
          position: data.position,
        },
      })
      return Response.json({ success: true, data: row }, { status: 201 })
    } catch {
      return Response.json(
        { success: false, error: { code: "CONFLICT", message: "Already attached" } },
        { status: 409 },
      )
    }
  }),
)
