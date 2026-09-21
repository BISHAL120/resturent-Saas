/**
 * @module entry-points
 * @path /api/branches/{branchId}/entry-points
 * @method GET
 * @summary List entry points (QR/NFC tokens) for a branch
 *
 * @response 200 { success: true, data: { items: EntryPointDTO[], nextCursor: string|null } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"
import { publicToken } from "../../../_shared/codes"

const paramsSchema = z.object({ branchId: z.string().min(1) })
const querySchema = paginationSchema.extend({
  status: z.enum(["active", "inactive", "revoked"]).optional(),
  tableId: z.string().optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = { branchId }
  if (q.status) where.status = q.status
  if (q.tableId) where.tableId = q.tableId
  const rows = await prisma.entryPoint.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { createdAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module entry-points
 * @path /api/branches/{branchId}/entry-points
 * @method POST
 * @summary Create a new entry point (QR/NFC) — generates a public token
 *
 * @body { type: "qr"|"nfc"|"short_url", tableId?, label?, campaign?, expiresAt? }
 *
 * @response 201 { success: true, data: EntryPointDTO }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  type: z.enum(["qr", "nfc", "short_url"]),
  tableId: z.string().optional(),
  label: z.string().max(120).optional(),
  campaign: z.string().max(120).optional(),
  expiresAt: z.string().datetime().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const row = await prisma.entryPoint.create({
    data: {
      branchId,
      type: data.type,
      tableId: data.tableId,
      label: data.label,
      campaign: data.campaign,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      publicToken: publicToken(16),
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: {
  id: string
  branchId: string
  tableId: string | null
  type: string
  publicToken: string
  label: string | null
  campaign: string | null
  status: string
  expiresAt: Date | null
  lastSeenAt: Date | null
  createdAt: Date
}) {
  return {
    ...r,
    expiresAt: r.expiresAt?.toISOString() ?? null,
    lastSeenAt: r.lastSeenAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  }
}