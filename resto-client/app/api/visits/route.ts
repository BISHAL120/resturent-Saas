/**
 * @module visits
 * @path /api/visits
 * @method POST
 * @summary Start a new visit for an anonymous visitor
 *
 * @body { visitorId: string, branchId: string, entryPointId?: string,
 *         channel: string, referrer?, utm?, deviceClass? }
 *
 * @response 201 { success: true, data: VisitDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseJson, parseQuery } from "../_shared/validate"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"
import { writeAudit } from "../_shared/audit"
import { readActor } from "../_shared/identity"

const bodySchema = z.object({
  visitorId: z.string().min(1),
  branchId: z.string().min(1),
  entryPointId: z.string().optional(),
  channel: z.enum(["qr", "nfc", "direct", "social", "search", "campaign", "other"]),
  referrer: z.string().max(500).optional(),
  utm: z.record(z.string(), z.string()).optional(),
  deviceClass: z.string().max(40).optional(),
  userAgentHash: z.string().max(128).optional(),
})

export const POST = withApi(async (req) => {
  const body = await parseJson(req, bodySchema)
  const visit = await prisma.visit.create({
    data: {
      visitorId: body.visitorId,
      branchId: body.branchId,
      entryPointId: body.entryPointId,
      channel: body.channel,
      referrer: body.referrer,
      utm: body.utm as Prisma.InputJsonValue | undefined,
      deviceClass: body.deviceClass,
      userAgentHash: body.userAgentHash,
    },
  })
  // Touch visitor.lastSeenAt
  await prisma.visitor.update({
    where: { id: body.visitorId },
    data: { lastSeenAt: new Date() },
  })
  // Touch entryPoint.lastSeenAt
  if (body.entryPointId) {
    await prisma.entryPoint.update({
      where: { id: body.entryPointId },
      data: { lastSeenAt: new Date() },
    }).catch(() => {})
  }
  await writeAudit(prisma, readActor(req), {
    action: "visits.create",
    entityType: "Visit",
    entityId: visit.id,
    branchId: body.branchId,
    after: { visitorId: body.visitorId, channel: body.channel },
  })
  return Response.json({ success: true, data: serialize(visit) }, { status: 201 })
})

/**
 * @module visits
 * @path /api/visits
 * @method GET
 * @summary List visits
 *
 * @query {string} [branchId]
 * @query {string} [visitorId]
 * @query {number} [limit=20]
 * @query {string} [cursor]
 *
 * @since 2026-09-21
 */
const querySchema = paginationSchema.extend({
  branchId: z.string().optional(),
  visitorId: z.string().optional(),
  status: z.enum(["open", "ended", "expired"]).optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.branchId) where.branchId = q.branchId
  if (q.visitorId) where.visitorId = q.visitorId
  if (q.status) where.status = q.status
  const rows = await prisma.visit.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { startedAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

function serialize(r: {
  id: string
  visitorId: string
  branchId: string
  entryPointId: string | null
  tableSessionId: string | null
  channel: string
  status: string
  startedAt: Date
  endedAt: Date | null
}) {
  return {
    ...r,
    startedAt: r.startedAt.toISOString(),
    endedAt: r.endedAt?.toISOString() ?? null,
  }
}