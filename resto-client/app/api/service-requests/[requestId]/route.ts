/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method GET
 * @summary Get a service request by ID
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ requestId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { requestId } = await parseParams(ctx, paramsSchema)
  const row = await prisma.serviceRequest.findUnique({ where: { id: requestId } })
  if (!row) throw new NotFoundError("ServiceRequest", requestId)
  return ok(serialize(row))
})

/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method PATCH
 * @summary Update a service request (ack / assign / resolve / cancel)
 *
 * @body {
 *   status?: "new"|"acknowledged"|"in_progress"|"completed"|"cancelled",
 *   priority?: "low"|"normal"|"high"|"urgent",
 *   assignedToId?: string,
 *   notes?: string,
 *   resolutionNotes?: string
 * }
 *
 * @response 200 { success: true, data: ServiceRequestDTO }
 *
 * @since 2026-09-21
 */
import type { Prisma } from "@prisma/client"

const patchSchema = z.object({
  status: z.enum(["new", "acknowledged", "in_progress", "completed", "cancelled"]).optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  assignedToId: z.string().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  resolutionNotes: z.string().max(500).nullable().optional(),
})

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  new: ["acknowledged", "in_progress", "completed", "cancelled"],
  acknowledged: ["in_progress", "completed", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
}

export const PATCH = withApi(async (req, ctx) => {
  const { requestId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = patchSchema.parse(body)

  const existing = await prisma.serviceRequest.findUnique({ where: { id: requestId } })
  if (!existing) throw new NotFoundError("ServiceRequest", requestId)

  if (data.status && data.status !== existing.status) {
    const ok = ALLOWED_TRANSITIONS[existing.status]?.includes(data.status)
    if (!ok) throw new Error(`Illegal transition: ${existing.status} → ${data.status}`)
  }

  const updateData: Prisma.ServiceRequestUpdateInput = { ...data }
  if (data.status === "acknowledged" && !existing.acknowledgedAt) {
    updateData.acknowledgedAt = new Date()
  }
  if (data.status === "completed" && !existing.resolvedAt) {
    updateData.resolvedAt = new Date()
  }

  const row = await prisma.serviceRequest.update({
    where: { id: requestId },
    data: updateData,
  })
  return ok(serialize(row))
})

/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method DELETE
 * @summary Cancel a service request
 *
 * @since 2026-09-21
 */
export const DELETE = withApi(async (_req, ctx) => {
  const { requestId } = await parseParams(ctx, paramsSchema)
  await prisma.serviceRequest.update({
    where: { id: requestId },
    data: { status: "cancelled", resolvedAt: new Date() },
  })
  return new Response(null, { status: 204 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "acknowledgedAt", "resolvedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}