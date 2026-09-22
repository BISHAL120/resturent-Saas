/**
 * @module menu-items
 * @path /api/menu/items
 * @method GET
 * @summary List menu items with filters — public storefront method
 *
 * NOTE: This route is intentionally NOT wrapped in `withTenant`. It powers
 * the public storefront menu (browsing by `branchId` / `menuId`), which
 * runs pre-auth via the QR/NFC entry point. Tenant context arrives in the
 * `branchId` query parameter (the entry point resolver looks it up
 * upstream). Unauthenticated access continues to work.
 *
 * @query {string} [menuId]
 * @query {string} [categoryId]
 * @query {string} [branchId] - resolved via menu.branchId
 * @query {string} [visibility]
 * @query {boolean} [isFeatured]
 * @query {boolean} [isPopular]
 * @query {boolean} [includeSoldOut] - default true
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertBranchChildInTenant,
} from "../../_shared"
import { parseQuery } from "../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../_shared/pagination"

const querySchema = paginationSchema.extend({
  menuId: z.string().optional(),
  categoryId: z.string().optional(),
  branchId: z.string().optional(),
  visibility: z.string().optional(),
  isFeatured: z.coerce.boolean().optional(),
  isPopular: z.coerce.boolean().optional(),
  includeSoldOut: z.coerce.boolean().default(true),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.menuId) where.menuId = q.menuId
  if (q.categoryId) where.categoryId = q.categoryId
  if (q.branchId) where.menu = { branchId: q.branchId }
  if (q.visibility) where.visibility = q.visibility
  if (q.isFeatured !== undefined) where.isFeatured = q.isFeatured
  if (q.isPopular !== undefined) where.isPopular = q.isPopular
  if (!q.includeSoldOut) where.isSoldOut = false

  const rows = await prisma.menuItem.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: {
      prices: true,
      allergens: { include: { allergen: true } },
      availability: true,
      modifierGroups: { include: { modifierGroup: { include: { options: true } } } },
      category: { select: { id: true, name: true, slug: true } },
    },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module menu-items
 * @path /api/menu/items
 * @method POST
 * @summary Create a menu item — staff only
 *
 * @auth Better Auth session required; the parent menu's branch must belong
 *       to the active organization.
 *
 * @body { menuId, categoryId, sku, name, description?, imageUrl?,
 *         basePrice: number, taxCategory?, prepMinutes?, station?,
 *         isFeatured?, isPopular?, position?, visibility? }
 *
 * @response 201 { success: true, data: MenuItemDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21 (migrated split per-method 2026-09-22)
 */
const bodySchema = z.object({
  menuId: z.string().min(1),
  categoryId: z.string().min(1),
  sku: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  imageUrl: z.string().url().optional(),
  basePrice: z.number().int().min(0),
  taxCategory: z.string().max(40).default("standard"),
  prepMinutes: z.number().int().min(0).max(180).default(15),
  station: z.enum(["kitchen", "bar", "grill", "dessert", "cold"]).default("kitchen"),
  isFeatured: z.boolean().default(false),
  isPopular: z.boolean().default(false),
  position: z.number().int().min(0).default(0),
  visibility: z.enum(["visible", "hidden", "scheduled"]).default("visible"),
})

export const POST = withApi(
  withTenant(async (req, ctx) => {
    const body = await req.json().catch(() => ({}))
    const data = bodySchema.parse(body)
    // Assert the parent menu's branch is in the active org.
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "menu",
      id: data.menuId,
    })
    try {
      const row = await prisma.menuItem.create({
        data: {
          ...data,
          prices: {
            create: {
              channel: "dine_in",
              amount: data.basePrice,
              currency: "USD",
            },
          },
        },
        include: { prices: true, allergens: true, modifierGroups: true },
      })
      return Response.json({ success: true, data: serialize(row) }, { status: 201 })
    } catch {
      return Response.json(
        { success: false, error: { code: "CONFLICT", message: "SKU already exists in this menu" } },
        { status: 409 },
      )
    }
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "scheduleStart", "scheduleEnd", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  // Also serialize nested price/availability timestamps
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
