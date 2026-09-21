/**
 * @module branch-hours
 * @path /api/branches/{branchId}/hours
 * @method GET
 * @summary Get operating hours for a branch (all 7 days)
 *
 * @response 200 { success: true, data: BranchHourDTO[] }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ branchId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const branch = await prisma.branch.findUnique({ where: { id: branchId } })
  if (!branch) throw new NotFoundError("Branch", branchId)
  const rows = await prisma.branchHours.findMany({
    where: { branchId },
    orderBy: { dayOfWeek: "asc" },
  })
  return ok(
    rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  )
})

/**
 * @module branch-hours
 * @path /api/branches/{branchId}/hours
 * @method PUT
 * @summary Replace all operating hours for a branch
 *
 * @body { hours: Array<{ dayOfWeek: number, openTime: string, closeTime: string, isClosed?: boolean }> }
 *
 * @response 200 { success: true, data: BranchHourDTO[] }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  hours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        openTime: z.string().regex(/^\d{2}:\d{2}$/, "must be HH:mm"),
        closeTime: z.string().regex(/^\d{2}:\d{2}$/, "must be HH:mm"),
        isClosed: z.boolean().default(false),
      }),
    )
    .length(7),
})

export const PUT = withApi(async (req, ctx) => {
  const { branchId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const { hours } = bodySchema.parse(body)
  const branch = await prisma.branch.findUnique({ where: { id: branchId } })
  if (!branch) throw new NotFoundError("Branch", branchId)

  await prisma.$transaction(
    hours.map((h) =>
      prisma.branchHours.upsert({
        where: { branchId_dayOfWeek: { branchId, dayOfWeek: h.dayOfWeek } },
        create: { ...h, branchId },
        update: { openTime: h.openTime, closeTime: h.closeTime, isClosed: h.isClosed },
      }),
    ),
  )
  const rows = await prisma.branchHours.findMany({
    where: { branchId },
    orderBy: { dayOfWeek: "asc" },
  })
  return ok(
    rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
  )
})