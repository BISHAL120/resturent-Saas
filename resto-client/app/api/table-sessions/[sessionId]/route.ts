/**
 * @module table-sessions
 * @path /api/table-sessions/{sessionId}
 * @method GET
 * @summary Get a table session by ID — tenant-scoped
 *
 * @auth Better Auth session required; the session's branch must belong to
 *       the active organization.
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import {
  ok,
  withApi,
  withTenant,
  assertBranchInTenant,
  NotFoundError,
} from "../../_shared"
import { parseParams } from "../../_shared/validate"

const paramsSchema = z.object({ sessionId: z.string().min(1) })

export const GET = withApi(
  withTenant(async (_req, ctx) => {
    const { sessionId } = await parseParams(ctx, paramsSchema)
    const row = await prisma.tableSession.findUnique({
      where: { id: sessionId },
      include: {
        orders: { select: { id: true, status: true, total: true, publicReference: true } },
        carts: { select: { id: true, status: true } },
        serviceRequests: { select: { id: true, type: true, status: true } },
      },
    })
    if (!row) throw new NotFoundError("TableSession", sessionId)
    await assertBranchInTenant(ctx.tenant, row.branchId, prisma)
    return ok({
      ...row,
      openedAt: row.openedAt.toISOString(),
      closedAt: row.closedAt?.toISOString() ?? null,
    })
  }),
)

/**
 * @module table-sessions
 * @path /api/table-sessions/{sessionId}
 * @method PATCH
 * @summary Update a table session (attach primary visitor/customer, set guestCount, close)
 *        — tenant-scoped
 *
 * @body { guestCount?, primaryVisitorId?, primaryCustomerId?, close? }
 *   - close: { reason?: string } - closes the session and frees the table
 *
 * @since 2026-09-21 (migrated to withTenant 2026-09-22)
 */
const patchSchema = z.object({
  guestCount: z.number().int().min(1).max(50).optional(),
  primaryVisitorId: z.string().nullable().optional(),
  primaryCustomerId: z.string().nullable().optional(),
  close: z
    .object({
      reason: z.string().max(200).optional(),
    })
    .optional(),
})

export const PATCH = withApi(
  withTenant(async (req, ctx) => {
    const { sessionId } = await parseParams(ctx, paramsSchema)
    const existing = await prisma.tableSession.findUnique({ where: { id: sessionId } })
    if (!existing) throw new NotFoundError("TableSession", sessionId)
    await assertBranchInTenant(ctx.tenant, existing.branchId, prisma)

    const body = await req.json().catch(() => ({}))
    const data = patchSchema.parse(body)

    if (data.close) {
      const updated = await prisma.tableSession.update({
        where: { id: sessionId },
        data: {
          status: "closed",
          closedAt: new Date(),
          closeReason: data.close.reason,
          guestCount: data.guestCount ?? existing.guestCount,
          primaryVisitorId: data.primaryVisitorId ?? existing.primaryVisitorId,
          primaryCustomerId: data.primaryCustomerId ?? existing.primaryCustomerId,
        },
      })
      // Free the table
      await prisma.table.update({
        where: { id: existing.tableId },
        data: { tableStatus: "cleaning" },
      })
      return ok({
        ...updated,
        openedAt: updated.openedAt.toISOString(),
        closedAt: updated.closedAt?.toISOString() ?? null,
      })
    }

    const updated = await prisma.tableSession.update({
      where: { id: sessionId },
      data: {
        guestCount: data.guestCount,
        primaryVisitorId: data.primaryVisitorId,
        primaryCustomerId: data.primaryCustomerId,
      },
    })
    return ok({
      ...updated,
      openedAt: updated.openedAt.toISOString(),
      closedAt: updated.closedAt?.toISOString() ?? null,
    })
  }),
)