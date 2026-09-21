/**
 * @module visitors
 * @path /api/visitors
 * @method POST
 * @summary Create or fetch an anonymous visitor
 *
 * Idempotent on `anonymousId` — returns the existing visitor if found, else creates one.
 *
 * @body { anonymousId: string, deviceClass?: string, userAgentHash?: string, consentState?: object }
 *
 * @response 200 { success: true, data: VisitorDTO }
 * @response 201 { success: true, data: VisitorDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseJson } from "../_shared/validate"
import { writeAudit } from "../_shared/audit"
import { readActor } from "../_shared/identity"

const bodySchema = z.object({
  anonymousId: z.string().min(8).max(64),
  deviceClass: z.string().max(40).optional(),
  userAgentHash: z.string().max(128).optional(),
  consentState: z.record(z.string(), z.unknown()).optional(),
})

export const POST = withApi(async (req) => {
  const body = await parseJson(req, bodySchema)
  const existing = await prisma.visitor.findUnique({
    where: { anonymousId: body.anonymousId },
  })
  if (existing) {
    // Touch lastSeenAt
    const updated = await prisma.visitor.update({
      where: { id: existing.id },
      data: { lastSeenAt: new Date() },
    })
    return ok(serialize(updated))
  }
  const created = await prisma.visitor.create({
    data: {
      anonymousId: body.anonymousId,
      deviceClass: body.deviceClass,
      userAgentHash: body.userAgentHash,
      consentState: body.consentState as Prisma.InputJsonValue | undefined,
    },
  })
  await writeAudit(prisma, readActor(req), {
    action: "visitors.create",
    entityType: "Visitor",
    entityId: created.id,
    after: { id: created.id, anonymousId: created.anonymousId },
  })
  return Response.json({ success: true, data: serialize(created) }, { status: 201 })
})

/**
 * @module visitors
 * @path /api/visitors
 * @method GET
 * @summary List visitors (admin)
 *
 * @query {number} [limit=20]
 * @query {string} [cursor]
 *
 * @response 200 { success: true, data: { items: VisitorDTO[], nextCursor: string|null } }
 *
 * @since 2026-09-21
 */
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

export const GET = withApi(async (req) => {
  const { cursor, limit } = paginationSchema.parse(Object.fromEntries(req.nextUrl.searchParams))
  const rows = await prisma.visitor.findMany({
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: { lastSeenAt: "desc" },
  })
  return ok({
    items: rows.slice(0, limit).map(serialize),
    nextCursor: buildNextCursor(rows, limit),
  })
})

function serialize(r: {
  id: string
  anonymousId: string
  firstSeenAt: Date
  lastSeenAt: Date
  deviceClass: string | null
  status: string
}) {
  return {
    ...r,
    firstSeenAt: r.firstSeenAt.toISOString(),
    lastSeenAt: r.lastSeenAt.toISOString(),
  }
}
