/**
 * @module loyalty
 * @path /api/loyalty/ledger/{customerId}
 * @method GET
 *               ANONYMOUS / SELF-SERVICE — no `withTenant`.
 * @summary Get the loyalty ledger (append-only history) for a customer.
 *
 * @description
 *   Same reasoning as `/api/loyalty/accounts/[customerId]`: customers
 *   view their own ledger through the customer self-service portal,
 *   staff view it through the CRM. The ledger is intentionally
 *   cross-tenant — the loyalty program rewards participation in any
 *   member restaurant, so restricting reads would break the feature.
 *
 * @query {number} [limit=50]
 * @query {"earn"|"redeem"|"expire"|"adjust"|"reverse"} [type]
 *
 * @response 200 { success: true, data: { items: LoyaltyLedgerEntryDTO[], nextCursor: string|null } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams, parseQuery } from "../../../_shared/validate"
import { paginationSchema, buildNextCursor } from "../../../_shared/pagination"

const paramsSchema = z.object({ customerId: z.string().min(1) })

const querySchema = paginationSchema.extend({
  type: z.string().optional(),
})

export const GET = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const q = parseQuery(req, querySchema)
  const customer = await prisma.customer.findUnique({ where: { id: customerId } })
  if (!customer) throw new NotFoundError("Customer", customerId)

  const where: Record<string, unknown> = { customerId }
  if (q.type) where.type = q.type

  const rows = await prisma.loyaltyLedgerEntry.findMany({
    where,
    take: q.limit + 1,
    ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    orderBy: { createdAt: "desc" },
  })
  return ok({
    items: rows.slice(0, q.limit).map(serialize),
    nextCursor: buildNextCursor(rows, q.limit),
  })
})

/**
 * @module loyalty
 * @path /api/loyalty/ledger/{customerId}
 * @method POST
 *               ANONYMOUS / SELF-SERVICE — no `withTenant`.
 * @summary Append a ledger entry (earn/redeem/expire/adjust) atomically.
 *
 * @description
 *   Customers self-redeem from their own portal; staff issue manual
 *   adjustments via the CRM. Same compromise as the GET — loyalty is a
 *   cross-tenant feature, so we keep this open. The transaction still
 *   enforces invariants (`newBalance >= 0`).
 *
 * @body {
 *   type: "earn"|"redeem"|"expire"|"adjust"|"reverse",
 *   points: number,
 *   sourceType?: string,
 *   sourceId?: string,
 *   reason?: string,
 *   expiresAt?: string
 * }
 *
 * @response 201 { success: true, data: LoyaltyLedgerEntryDTO }
 *
 * @since 2026-09-21
 */
import { ConflictError } from "../../../_shared/errors"

const bodySchema = z.object({
  type: z.enum(["earn", "redeem", "expire", "adjust", "reverse"]),
  points: z.number().int(),
  sourceType: z.string().max(40).optional(),
  sourceId: z.string().max(80).optional(),
  reason: z.string().max(200).optional(),
  expiresAt: z.string().datetime().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  const customer = await prisma.customer.findUnique({ where: { id: customerId } })
  if (!customer) throw new NotFoundError("Customer", customerId)

  const result = await prisma.$transaction(async (tx) => {
    const account =
      (await tx.loyaltyAccount.findUnique({ where: { customerId } })) ??
      (await tx.loyaltyAccount.create({ data: { customerId } }))

    const newBalance = account.pointsBalance + data.points
    if (newBalance < 0) throw new ConflictError("Insufficient points")

    const updated = await tx.loyaltyAccount.update({
      where: { id: account.id },
      data: {
        pointsBalance: newBalance,
        lifetimeEarned:
          data.type === "earn" ? account.lifetimeEarned + data.points : account.lifetimeEarned,
        lifetimeRedeemed:
          data.type === "redeem" ? account.lifetimeRedeemed + Math.abs(data.points) : account.lifetimeRedeemed,
      },
    })

    const entry = await tx.loyaltyLedgerEntry.create({
      data: {
        customerId,
        type: data.type,
        points: data.points,
        balance: updated.pointsBalance,
        sourceType: data.sourceType,
        sourceId: data.sourceId,
        reason: data.reason,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      },
    })
    return { account: updated, entry }
  })

  return Response.json({ success: true, data: serialize(result.entry) }, { status: 201 })
})

function serialize(r: Record<string, unknown>) {
  const copy = { ...r }
  for (const key of ["createdAt", "expiresAt"]) {
    const v = copy[key]
    if (v instanceof Date) copy[key] = v.toISOString()
    if (v === null) copy[key] = null
  }
  return copy
}