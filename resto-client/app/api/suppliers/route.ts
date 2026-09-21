/**
 * @module suppliers
 * @path /api/suppliers
 * @method GET
 * @summary List suppliers
 *
 * @since 2026-09-21
 */
import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"

export const GET = withApi(async () => {
  const rows = await prisma.supplier.findMany({ orderBy: { name: "asc" } })
  return ok(rows.map(serialize))
})

/**
 * @module suppliers
 * @path /api/suppliers
 * @method POST
 * @summary Create a supplier
 *
 * @body { name, contactName?, phone?, email?, address?, leadTimeDays?, paymentTerms? }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

const bodySchema = z.object({
  name: z.string().min(1).max(120),
  contactName: z.string().max(120).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  address: z.string().max(500).optional(),
  leadTimeDays: z.number().int().min(0).optional(),
  paymentTerms: z.string().max(120).optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.supplier.create({ data: { ...data, status: "active" } })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}