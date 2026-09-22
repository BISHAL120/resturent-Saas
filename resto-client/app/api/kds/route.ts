/**
 * @module kds
 * @path /api/kds
 * @method GET
 * @summary Query the kitchen display — tenant-scoped
 *
 * @description
 *   Returns a flat list of items being prepared/served, filtered by branch,
 *   station, and order status. Suitable for a KDS UI to refresh on a poll.
 *   Items are de-normalized with order + table references for kitchen display.
 *
 *   Staff-only. Tenant-scoped: every order surfaced belongs to a branch in
 *   the active organization. If `branchId` is passed, it must also be in the
 *   active org (otherwise 403).
 *
 * @auth Better Auth session required.
 *
 * @query {string} [branchId] - must belong to the active org
 * @query {"kitchen"|"bar"|"grill"|"dessert"|"cold"} [station]
 * @query {"submitted"|"accepted"|"preparing"} [status]
 *   default includes submitted, accepted, preparing
 * @query {number} [limit=50]
 *
 * @response 200 { success: true, data: { orders: [...], fetchedAt: string } }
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
  assertBranchInTenant,
} from "../_shared"
import { parseQuery } from "../_shared/validate"

const querySchema = z.object({
  branchId: z.string().optional(),
  station: z.enum(["kitchen", "bar", "grill", "dessert", "cold"]).optional(),
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

const KITCHEN_STATUSES = ["submitted", "accepted", "preparing"]

export const GET = withApi(
  withTenant(async (req, ctx) => {
    const q = parseQuery(req, querySchema)
    const statuses = q.status ? [q.status] : KITCHEN_STATUSES

    // If a branchId was supplied, verify it belongs to the active tenant.
    if (q.branchId) {
      await assertBranchInTenant(ctx.tenant, q.branchId, prisma)
    }

    // Tenant-scoped where: every order must be in a branch of the active org.
    const tenantBranches = await prisma.branch.findMany({
      where: { organizationId: ctx.tenant.organizationId, deletedAt: null },
      select: { id: true },
    })
    const tenantBranchIds = tenantBranches.map((b) => b.id)

    const where: Record<string, unknown> = {
      status: { in: statuses },
      branchId: q.branchId
        ? q.branchId
        : { in: tenantBranchIds },
      items: {
        some: q.station ? { station: q.station } : {},
      },
    }

    const orders = await prisma.order.findMany({
      where,
      take: q.limit,
      orderBy: { placedAt: "asc" },
      include: {
        items: {
          where: q.station ? { station: q.station } : {},
          include: { modifiers: true },
          orderBy: { createdAt: "asc" },
        },
      },
    })

    return ok({
      orders: orders.map((o) => ({
        orderId: o.id,
        publicReference: o.publicReference,
        status: o.status,
        tableLabel: o.tableLabel ?? null,
        placedAt: o.placedAt.toISOString(),
        items: o.items.map((it) => ({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          notes: it.notes ?? null,
          station: it.station ?? "kitchen",
          status: it.status,
          modifiers: it.modifiers.map((m) => ({
            name: m.name,
            priceDelta: m.priceDelta,
          })),
        })),
      })),
      fetchedAt: new Date().toISOString(),
    })
  }),
)
