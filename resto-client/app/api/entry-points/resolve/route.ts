/**
 * @module entry-points
 * @path /api/entry-points/resolve
 * @method POST
 * @summary Resolve a public QR/NFC token to branch/table context
 *
 * Returns the branch, optional table, and metadata needed to start a visit.
 * Does NOT create a visit — call POST /api/visits to record the visit.
 *
 * @body { publicToken: string }
 *
 * @response 200 { success: true, data: { entryPoint, branch, table } }
 * @response 404 { success: false, error: { code: "NOT_FOUND" } }
 * @response 410 { success: false, error: { code: "GONE" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError, GoneError } from "../../_shared"
import { parseJson } from "../../_shared/validate"

const bodySchema = z.object({
  publicToken: z.string().min(4).max(64),
})

export const POST = withApi(async (req) => {
  const body = await parseJson(req, bodySchema)
  const ep = await prisma.entryPoint.findUnique({
    where: { publicToken: body.publicToken },
    include: { branch: true, table: true },
  })
  if (!ep) throw new NotFoundError("EntryPoint")
  if (ep.status === "revoked" || ep.status === "inactive") {
    throw new GoneError(`Entry point is ${ep.status}`)
  }
  if (ep.expiresAt && ep.expiresAt < new Date()) {
    throw new GoneError("Entry point has expired")
  }

  // Update lastSeenAt (best effort)
  await prisma.entryPoint.update({
    where: { id: ep.id },
    data: { lastSeenAt: new Date() },
  }).catch(() => {})

  return ok({
    entryPoint: {
      id: ep.id,
      type: ep.type,
      label: ep.label,
      campaign: ep.campaign,
      status: ep.status,
      branchId: ep.branchId,
      tableId: ep.tableId,
    },
    branch: {
      id: ep.branch.id,
      name: ep.branch.name,
      slug: ep.branch.slug,
      timezone: ep.branch.timezone,
      currency: ep.branch.currency,
      taxRateBps: ep.branch.taxRateBps,
      serviceChargeBps: ep.branch.serviceChargeBps,
      openStatus: ep.branch.openStatus,
    },
    table: ep.table
      ? {
          id: ep.table.id,
          label: ep.table.label,
          capacity: ep.table.capacity,
          tableStatus: ep.table.tableStatus,
        }
      : null,
  })
})