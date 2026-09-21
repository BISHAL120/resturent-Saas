/**
 * @module menu
 * @path /api/menu/allergens
 * @method GET
 * @summary List all allergens
 *
 * @since 2026-09-21
 */
import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../_shared"

export const GET = withApi(async () => {
  const rows = await prisma.allergen.findMany({ orderBy: { name: "asc" } })
  return ok(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })))
})

/**
 * @module menu
 * @path /api/menu/allergens
 * @method POST
 * @summary Create an allergen
 *
 * @body { code: string, name: string, iconUrl?, severity? }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

const bodySchema = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(80),
  iconUrl: z.string().url().optional(),
  severity: z.enum(["info", "warning", "danger"]).default("info"),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  try {
    const row = await prisma.allergen.create({ data })
    return Response.json(
      { success: true, data: { ...row, createdAt: row.createdAt.toISOString() } },
      { status: 201 },
    )
  } catch (e) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Allergen code already exists" } },
      { status: 409 },
    )
  }
})