/**
 * @module menu
 * @path /api/menu/items/{itemId}/allergens
 * @method POST
 * @summary Attach an allergen to a menu item — staff only
 *
 * @auth Better Auth session required; the menu item must belong to a menu
 *       whose branch is in the active organization.
 *
 * @body { allergenId: string, severity?: "contains"|"may_contain"|"trace" }
 *
 * @response 201 { success: true, data: ItemAllergenDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertMenuItemInTenant,
} from "../../../../_shared"
import { parseParams } from "../../../../_shared/validate"

const paramsSchema = z.object({ itemId: z.string().min(1) })
const bodySchema = z.object({
  allergenId: z.string().min(1),
  severity: z.enum(["contains", "may_contain", "trace"]).default("contains"),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { itemId } = await parseParams(ctx, paramsSchema)
    await assertMenuItemInTenant(ctx.tenant, prisma, itemId)
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    try {
      const row = await prisma.itemAllergen.create({
        data: { menuItemId: itemId, allergenId: data.allergenId, severity: data.severity },
      })
      return Response.json({ success: true, data: row }, { status: 201 })
    } catch {
      return Response.json(
        { success: false, error: { code: "CONFLICT", message: "Allergen already attached" } },
        { status: 409 },
      )
    }
  }),
)
