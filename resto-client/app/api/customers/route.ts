/**
 * @module customers
 * @path /api/customers
 * @method GET
 * @summary List customers (CRM)
 *
 * @query {string} [q] - search display name/email/phone
 * @query {string} [status]
 * @query {number} [limit=20]
 * @query {string} [cursor]
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../_shared"
import { parseQuery } from "../_shared/validate"
import { paginationSchema, buildNextCursor } from "../_shared/pagination"

const querySchema = paginationSchema.extend({
  q: z.string().min(1).max(200).optional(),
  status: z.enum(["active", "merged", "deleted"]).optional(),
})

export const GET = withApi(async (req) => {
  const q = parseQuery(req, querySchema)
  const where: Record<string, unknown> = {}
  if (q.status) where.status = q.status
  if (q.q) {
    where.OR = [
      { displayName: { contains: q.q, mode: "insensitive" } },
      { email: { contains: q.q, mode: "insensitive" } },
      { phone: { contains: q.q } },
    ]
  }
  const rows = await prisma.customer.findMany({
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
 * @module customers
 * @path /api/customers
 * @method POST
 * @summary Create a customer record
 *
 * @body { displayName: string, phone?, email?, birthday?, language?,
 *         consent?, tags?, notes? }
 *
 * @response 201 { success: true, data: CustomerDTO }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  displayName: z.string().min(1).max(200),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional(),
  birthday: z.string().datetime().optional(),
  language: z.string().max(20).optional(),
  consent: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().max(2000).optional(),
})

export const POST = withApi(async (req) => {
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)

  if (body.phone || body.email) {
    const dup = await prisma.customer.findFirst({
      where: {
        OR: [
          body.phone ? { phone: body.phone } : undefined,
          body.email ? { email: body.email } : undefined,
        ].filter(Boolean) as Record<string, unknown>[],
      },
    })
    if (dup) {
      return Response.json(
        { success: false, error: { code: "CONFLICT", message: "Customer with that phone or email already exists" } },
        { status: 409 },
      )
    }
  }

  const row = await prisma.customer.create({
    data: {
      displayName: data.displayName,
      phone: data.phone,
      email: data.email,
      birthday: data.birthday ? new Date(data.birthday) : undefined,
      language: data.language,
      consent: data.consent as never,
      tags: data.tags ?? [],
      notes: data.notes,
    },
  })
  return Response.json({ success: true, data: serialize(row) }, { status: 201 })
})

function serialize(r: {
  id: string
  displayName: string
  phone: string | null
  phoneVerified: boolean
  email: string | null
  emailVerified: boolean
  birthday: Date | null
  language: string | null
  tags: string[]
  status: string
  createdAt: Date
  updatedAt: Date
}) {
  return {
    ...r,
    birthday: r.birthday?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}