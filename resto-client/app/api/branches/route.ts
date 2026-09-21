/**
 * @module branches
 * @path /api/branches
 * @method GET
 * @summary List branches (optionally filtered by organization)
 *
 * @query {string} [organizationId]
 * @query {"open"|"closed"|"renovating"} [openStatus]
 *
 * @response 200 { success: true, data: BranchDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  organizationId: z.string().optional(),
  openStatus: z.string().optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = { deletedAt: null }
  if (q.organizationId) where.organizationId = q.organizationId
  if (q.openStatus) where.openStatus = q.openStatus
  const rows = await prisma.branch.findMany({
    where,
    include: { organization: { select: { id: true, name: true, slug: true } } },
    orderBy: { name: "asc" },
  })
  return ok(rows.map(serialize))
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "deletedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}