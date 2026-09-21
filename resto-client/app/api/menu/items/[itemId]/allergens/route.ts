/**
 * @module menu
 * @path /api/menu/items/{itemId}/allergens
 * @method POST
 * @summary Attach an allergen to a menu item
 *
 * @body { allergenId: string, severity?: "contains"|"may_contain"|"trace" }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({ itemId: z.string().min(1) })
const bodySchema = z.object({
  allergenId: z.string().min(1),
  severity: z.enum(["contains", "may_contain", "trace"]).default("contains"),
})

export const POST = withApi(async (req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  try {
    const row = await prisma.itemAllergen.create({
      data: { menuItemId: itemId, allergenId: data.allergenId, severity: data.severity },
    })
    return Response.json({ success: true, data: row }, { status: 201 })
  } catch (e) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Allergen already attached" } },
      { status: 409 },
    )
  }
})