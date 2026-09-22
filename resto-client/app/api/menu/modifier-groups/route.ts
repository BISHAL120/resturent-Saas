/**
 * @module menu
 * @path /api/menu/modifier-groups
 * @method POST
 * @summary Create a modifier group (e.g. "Cooking preference")
 *
 * NOTE: Modifier groups are currently a global reference table (no
 * `branchId` in the schema). Tenant scoping happens at the join:
 * `ItemModifierGroup` ↔ `MenuItem` ↔ `Menu` ↔ `Branch`. As a result this
 * route stays `withApi`-only. Reconsider when modifier groups become
 * per-branch.
 *
 * @body { name: string, description?, minSelect?, maxSelect?, isRequired?, repeatBehavior?, options: Array<{name, priceDelta?, isDefault?, isAvailable?}> }
 *
 * @since 2026-09-21 (deferred tenant scoping — schema lacks branchId)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../_shared"

const optionSchema = z.object({
  name: z.string().min(1).max(120),
  priceDelta: z.number().int().default(0),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
})

const bodySchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  minSelect: z.number().int().min(0).default(0),
  maxSelect: z.number().int().min(1).default(1),
  isRequired: z.boolean().default(false),
  repeatBehavior: z.enum(["none", "per_item"]).default("none"),
  options: z.array(optionSchema).min(1),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.modifierGroup.create({
    data: {
      name: data.name,
      description: data.description,
      minSelect: data.minSelect,
      maxSelect: data.maxSelect,
      isRequired: data.isRequired,
      repeatBehavior: data.repeatBehavior,
      options: { create: data.options },
    },
    include: { options: true },
  })
  return Response.json({ success: true, data: row }, { status: 201 })
})

/**
 * @module menu
 * @path /api/menu/modifier-groups
 * @method GET
 * @summary List modifier groups
 *
 * @since 2026-09-21 (deferred tenant scoping — schema lacks branchId)
 */
export const GET = withApi(async () => {
  const rows = await prisma.modifierGroup.findMany({
    include: { options: true },
    orderBy: { name: "asc" },
  })
  return ok(rows)
})
