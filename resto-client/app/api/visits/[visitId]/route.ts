/**
 * @module visits
 * @path /api/visits/{visitId}
 * @method GET
 * @summary Get a visit by ID
 *
 * @response 200 { success: true, data: VisitDTO }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ visitId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { visitId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.visit.findUnique({ where: { id: visitId } })
  if (!row) throw new NotFoundError("Visit", visitId)
  return ok({
    ...row,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
  })
})

/**
 * @module visits
 * @path /api/visits/{visitId}
 * @method PATCH
 * @summary Update a visit (e.g. end it or attach a table session)
 *
 * @body { status?, endedAt?, tableSessionId? }
 *
 * @since 2026-09-21
 */
const patchSchema = z.object({
  status: z.enum(["open", "ended", "expired"]).optional(),
  endedAt: z.string().datetime().optional(),
  tableSessionId: z.string().nullable().optional(),
})

export const PATCH = withApi(async (req, ctx) => {
  const { visitId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)
  const row = await prisma.visit.update({
    where: { id: visitId },
    data: {
      ...data,
      endedAt: data.endedAt ? new Date(data.endedAt) : undefined,
    },
  })
  return ok({
    ...row,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
  })
})