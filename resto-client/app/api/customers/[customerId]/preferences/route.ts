/**
 * @module customer-preferences
 * @path /api/customers/{customerId}/preferences
 * @method GET
 * @summary List customer preferences (dietary, allergen, seating, etc.)
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ customerId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.customerPreference.findMany({
    where: { customerId },
    orderBy: { key: "asc" },
  })
  return ok(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })))
})

/**
 * @module customer-preferences
 * @path /api/customers/{customerId}/preferences
 * @method PUT
 * @summary Upsert a single customer preference (idempotent on key)
 *
 * @body { key: string, value: string, source?: "customer"|"inferred"|"staff" }
 *
 * @response 200 { success: true, data: CustomerPreferenceDTO }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  key: z.string().min(1).max(80),
  value: z.string().min(1).max(1000),
  source: z.enum(["customer", "inferred", "staff"]).default("customer"),
})

export const PUT = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.customerPreference.upsert({
    where: { customerId_key: { customerId, key: data.key } },
    create: { customerId, ...data },
    update: { value: data.value, source: data.source },
  })
  return ok({ ...row, createdAt: row.createdAt.toISOString() })
})