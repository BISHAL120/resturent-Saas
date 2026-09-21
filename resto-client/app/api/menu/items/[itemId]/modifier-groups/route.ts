/**
 * @module menu
 * @path /api/menu/items/{itemId}/modifier-groups
 * @method POST
 * @summary Attach a modifier group to a menu item
 *
 * @body { modifierGroupId: string, position?: number }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({ itemId: z.string().min(1) })
const bodySchema = z.object({
  modifierGroupId: z.string().min(1),
  position: z.number().int().min(0).default(0),
})

export const POST = withApi(async (req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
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
  } catch (e) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Already attached" } },
      { status: 409 },
    )
  }
})

/**
 * @module menu
 * @path /api/menu/items/{itemId}/modifier-groups
 * @method GET
 * @summary List modifier groups attached to a menu item (with options)
 *
 * @since 2026-09-21
 */
export const GET = withApi(async (_req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.itemModifierGroup.findMany({
    where: { menuItemId: itemId },
    include: { modifierGroup: { include: { options: true } } },
    orderBy: { position: "asc" },
  })
  return ok(rows)
})