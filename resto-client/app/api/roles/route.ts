/**
 * @module roles
 * @path /api/roles
 * @method GET
 * @summary List roles
 *
 * @since 2026-09-21
 */
import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"

export const GET = withApi(async () => {
  const rows = await prisma.role.findMany({
    include: { _count: { select: { employees: true } } },
    orderBy: { name: "asc" },
  })
  return ok(rows.map(serialize))
})

/**
 * @module roles
 * @path /api/roles
 * @method POST
 * @summary Create a role
 *
 * @body { name, description?, permissions?: string[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { ConflictError } from "../_shared/errors"

const bodySchema = z.object({
  name: z.string().min(1).max(60),
  description: z.string().max(500).optional(),
  permissions: z.array(z.string().max(60)).default([]),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  try {
    const row = await prisma.role.create({ data })
    return Response.json({ success: true, data: serialize(row) }, { status: 201 })
  } catch {
    throw new ConflictError("Role name already exists")
  }
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
  }
  return copy
}