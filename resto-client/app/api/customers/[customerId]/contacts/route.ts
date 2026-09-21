/**
 * @module customer-contacts
 * @path /api/customers/{customerId}/contacts
 * @method GET
 * @summary List customer contacts (phone/email/etc.)
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ customerId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const rows = await prisma.customerContact.findMany({
    where: { customerId },
    orderBy: [{ isPrimary: "desc" }, { type: "asc" }],
  })
  return ok(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })))
})

/**
 * @module customer-contacts
 * @path /api/customers/{customerId}/contacts
 * @method POST
 * @summary Add a contact channel to a customer
 *
 * @body { type: "phone"|"email"|"whatsapp"|"other", value: string,
 *         isPrimary?: boolean, verified?: boolean }
 *
 * @response 201 { success: true, data: CustomerContactDTO }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21
 */
const bodySchema = z.object({
  type: z.enum(["phone", "email", "whatsapp", "other"]),
  value: z.string().min(1).max(200),
  isPrimary: z.boolean().default(false),
  verified: z.boolean().default(false),
})

export const POST = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  try {
    const row = await prisma.customerContact.create({
      data: {
        customerId,
        type: data.type,
        value: data.value,
        isPrimary: data.isPrimary,
        verified: data.verified,
        verifiedAt: data.verified ? new Date() : undefined,
      },
    })
    return Response.json(
      { success: true, data: { ...row, createdAt: row.createdAt.toISOString() } },
      { status: 201 },
    )
  } catch (e) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Contact already exists for this customer" } },
      { status: 409 },
    )
  }
})