/**
 * @module service-requests
 * @path /api/service-requests
 * @method GET
 * @summary List service requests (water / bill / help) with filtering
 *        — tenant-scoped
 *
 * @auth Better Auth session required; if `branchId` is supplied it must
 *       be in the active organization. Without `branchId`, returns
 *       requests from every branch in the org.
 *
 * @query {string} [branchId]
 * @query {string} [tableSessionId]
 * @query {"new"|"acknowledged"|"in_progress"|"completed"|"cancelled"} [status]
 * @query {"water"|"bill"|"cutlery"|"help"|"custom"} [type]
 * @query {"low"|"normal"|"high"|"urgent"} [priority]
 *
 * @response 200 { success: true, data: { items: ServiceRequestDTO[], nextCursor: string|null } }
 * @response 401 { success: false, error: { code: "UNAUTHORIZED" } }
 * @response 403 { success: false, error: { code: "FORBIDDEN" } }
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, withTenant } from "../_shared"
import { parseQuery } from "../_shared/validate"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

const querySchema = paginationSchema.extend({
  branchId: z.string().optional(),
  tableSessionId: z.string().optional(),
  status: z.string().optional(),
  type: z.string().optional(),
  priority: z.string().optional(),
})

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)

    const where: Record<string, unknown> = {
      branchId: q.branchId && tenantBranchIds.includes(q.branchId)
        ? q.branchId
        : { in: tenantBranchIds },
    }
    if (q.tableSessionId) where.tableSessionId = q.tableSessionId
    if (q.status) where.status = q.status
    if (q.type) where.type = q.type
    if (q.priority) where.priority = q.priority

    const rows = await prisma.serviceRequest.findMany({
      where,
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    })
    return ok({
      items: rows.slice(0, q.limit).map(serialize),
      nextCursor: buildNextCursor(rows, q.limit),
    })
  }),
)

/**
 * @module service-requests
 * @path /api/service-requests
 * @method POST
 *               ANONYMOUS / GUEST TAP — no `withTenant`.
 * @summary Create a service request (guest tap "need water" / "bill" / etc.)
 *
 * @description
 *   Hit by the in-table QR code flow before the guest has identified
 *   themselves to an org. The branch existence check only ensures the
 *   row points to a real branch — staff on that branch receive the
 *   request via the GET endpoint above (which IS tenant-scoped).
 *
 * @body {
 *   branchId: string,
 *   tableSessionId?: string,
 *   orderId?: string,
 *   visitorId?: string,
 *   visitId?: string,
 *   type: "water"|"bill"|"cutlery"|"help"|"custom",
 *   priority?: "low"|"normal"|"high"|"urgent",
 *   notes?: string
 * }
 *
 * @response 201 { success: true, data: ServiceRequestDTO }
 *
 * @since 2026-09-21
 */
import { NotFoundError } from "../_shared/errors"

const bodySchema = z.object({
  branchId: z.string().min(1),
  tableSessionId: z.string().optional(),
  orderId: z.string().optional(),
  visitorId: z.string().optional(),
  visitId: z.string().optional(),
  type: z.enum(["water", "bill", "cutlery", "help", "custom"]),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
  notes: z.string().max(500).optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: data.branchId } })
  if (!branch) throw new NotFoundError("Branch", data.branchId)
  const row = await prisma.serviceRequest.create({
    data: { ...data, status: "new" },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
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