/**
 * @module menu-items
 * @path /api/menu/items/{itemId}
 * @method GET
 * @summary Get a menu item with prices, allergens, availability, modifier groups
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ itemId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.menuItem.findUnique({
    where: { id: itemId },
    include: {
      prices: true,
      allergens: { include: { allergen: true } },
      availability: true,
      modifierGroups: { include: { modifierGroup: { include: { options: true } } } },
      category: { select: { id: true, name: true, slug: true } },
      menu: { select: { id: true, name: true, branchId: true } },
    },
  })
  if (!row) throw new NotFoundError("MenuItem", itemId)
  return ok(serialize(row))
})

/**
 * @module menu-items
 * @path /api/menu/items/{itemId}
 * @method PATCH
 * @summary Update a menu item
 *
 * @body { name?, description?, imageUrl?, basePrice?, taxCategory?,
 *         prepMinutes?, station?, isFeatured?, isPopular?, isSoldOut?,
 *         position?, visibility? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  taxCategory: z.string().max(40).optional(),
  prepMinutes: z.number().int().min(0).max(180).optional(),
  station: z.enum(["kitchen", "bar", "grill", "dessert", "cold"]).optional(),
  isFeatured: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isSoldOut: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
  visibility: z.enum(["visible", "hidden", "scheduled"]).optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const row = await prisma.menuItem.update({ where: { id: itemId }, data })
  return ok(serialize(row))
})

/**
 * @module menu-items
 * @path /api/menu/items/{itemId}
 * @method DELETE
 * @summary Soft-delete a menu item
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { itemId } = await parseParams(ctx, paramsSchema)
  await prisma.menuItem.update({
    where: { id: itemId },
    data: { deletedAt: new Date(), visibility: "hidden" },
  })
  return new Response(null, { status: 204 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "scheduleStart", "scheduleEnd", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  if (Array.isArray(copy.prices)) {
    copy.prices = copy.prices.map((p: Record<string, unknown>) => {
      const p2 = { ...p }
      if (p2.effectiveFrom instanceof Date) p2.effectiveFrom = p2.effectiveFrom.toISOString()
      if (p2.effectiveTo instanceof Date) p2.effectiveTo = p2.effectiveTo.toISOString()
      if (p2.createdAt instanceof Date) p2.createdAt = p2.createdAt.toISOString()
      return p2
    })
  }
  return copy
}