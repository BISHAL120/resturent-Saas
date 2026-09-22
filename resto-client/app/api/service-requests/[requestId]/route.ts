/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method GET
 * @summary Get a service request by ID — tenant-scoped
 *
 * @auth Better Auth session required; the request must belong to a branch
 *       in the active organization.
 *
 * @response 200 { success: true, data: ServiceRequestDTO }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertBranchChildInTenant,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ requestId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { requestId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "serviceRequest",
      id: requestId,
    })
    const row = await prisma.serviceRequest.findUnique({ where: { id: requestId } })
    if (!row) {
      throw new Error("ServiceRequest not found in this organization")
    }
    return ok(serialize(row))
  }),
)

/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method PATCH
 * @summary Update a service request (ack / assign / resolve / cancel) — tenant-scoped
 *
 * @auth Better Auth session required; the request must belong to a branch
 *       in the active organization.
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
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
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

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { requestId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "serviceRequest",
      id: requestId,
    })
    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)

    const existing = await prisma.serviceRequest.findUnique({ where: { id: requestId } })
    if (!existing) throw new Error("ServiceRequest not found in this organization")

    if (data.status && data.status !== existing.status) {
      const okTransition = ALLOWED_TRANSITIONS[existing.status]?.includes(data.status)
      if (!okTransition) {
        throw new Error(`Illegal transition: ${existing.status} → ${data.status}`)
      }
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
  }),
)

/**
 * @module service-requests
 * @path /api/service-requests/{requestId}
 * @method DELETE
 * @summary Cancel a service request — tenant-scoped
 *
 * @auth Better Auth session required; the request must belong to a branch
 *       in the active organization.
 *
 * @response 204
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
export const DELETE = withApi(
  withTenant(async (_req, ctx) => {
    const { requestId } = await parseParams(ctx, paramsSchema)
    await assertBranchChildInTenant(ctx.tenant, prisma, {
      table: "serviceRequest",
      id: requestId,
    })
    await prisma.serviceRequest.update({
      where: { id: requestId },
      data: { status: "cancelled", resolvedAt: new Date() },
    })
    return new Response(null, { status: 204 })
  }),
)

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "updatedAt", "acknowledgedAt", "resolvedAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}