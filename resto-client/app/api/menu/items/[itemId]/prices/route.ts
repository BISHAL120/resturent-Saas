/**
 * @module menu-items
 * @path /api/menu/items/{itemId}/prices
 * @method GET
 * @summary List all prices (per channel) for a menu item — public storefront method
 *
 * NOTE: This GET stays public. Storefronts render prices per channel
 * (dine_in / pickup / etc.) before login.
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
  const rows = await prisma.price.findMany({
    where: { menuItemId: itemId },
    orderBy: { effectiveFrom: "desc" },
  })
  return ok(
    rows.map((r) => ({
      ...r,
      effectiveFrom: r.effectiveFrom.toISOString(),
      effectiveTo: r.effectiveTo?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  )
})

/**
 * @module menu-items
 * @path /api/menu/items/{itemId}/prices
 * @method POST
 * @summary Add a new price row (channel-specific or scheduled) — staff only
 *
 * @auth Better Auth session required; the menu item must belong to a menu
 *       whose branch is in the active organization.
 *
 * @body { channel: "dine_in"|"pickup"|"delivery"|"online", amount: number,
 *         currency?: string, effectiveFrom?: string, effectiveTo?: string }
 *
 * @response 201 { success: true, data: PriceDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import {
  withTenant,
  assertMenuItemInTenant,
} from "../../../../_shared"

const bodySchema = z.object({
  channel: z.enum(["dine_in", "pickup", "delivery", "online"]).default("dine_in"),
  amount: z.number().int().min(0),
  currency: z.string().length(3).default("USD"),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional(),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const { itemId } = await parseParams(ctx, paramsSchema)
    await assertMenuItemInTenant(ctx.tenant, prisma, itemId)
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    const row = await prisma.price.create({
      data: {
        menuItemId: itemId,
        channel: data.channel,
        amount: data.amount,
        currency: data.currency,
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : undefined,
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : undefined,
      },
    })
    return Response.json(
      {
        success: true,
        data: {
          ...row,
          effectiveFrom: row.effectiveFrom.toISOString(),
          effectiveTo: row.effectiveTo?.toISOString() ?? null,
          createdAt: row.createdAt.toISOString(),
        },
      },
      { status: 201 },
    )
  }),
)