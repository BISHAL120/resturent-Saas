/**
 * @module identity-links
 * @path /api/customers/{customerId}/identity-links
 * @method POST
 * @summary Link an anonymous visitor to this customer (audit-trailed)
 *
 * @body { visitorId: string, method: "phone_verify"|"email_verify"|"receipt_token"|"order_proof",
 *         proof?: object, linkedByType?: "visitor"|"customer"|"staff", linkedById?: string }
 *
 * @response 201 { success: true, data: IdentityLinkDTO }
 * @response 409 { success: false, error: { code: "CONFLICT" } }
 *
 * @since 2026-09-21
 */
import { z } from "zod"
import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

import { ok, withApi } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"
import { writeAudit } from "../../../_shared/audit"
import { readActor } from "../../../_shared/identity"

const paramsSchema = z.object({ customerId: z.string().min(1) })
const bodySchema = z.object({
  visitorId: z.string().min(1),
  method: z.enum(["phone_verify", "email_verify", "receipt_token", "order_proof"]),
  proof: z.record(z.string(), z.unknown()).optional(),
  linkedByType: z.enum(["visitor", "customer", "staff"]).default("customer"),
  linkedById: z.string().optional(),
})

export const POST = withApi(async (req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const body = await req.json().catch(() => ({}))
  const data = bodySchema.parse(body)
  try {
    const row = await prisma.identityLink.create({
      data: {
        customerId,
        visitorId: data.visitorId,
        method: data.method,
        proof: data.proof as Prisma.InputJsonValue | undefined,
        linkedByType: data.linkedByType,
        linkedById: data.linkedById,
      },
    })
    await writeAudit(prisma, readActor(req), {
      action: "customers.identity_link",
      entityType: "IdentityLink",
      entityId: row.id,
      after: { customerId, visitorId: data.visitorId, method: data.method },
    })
    return Response.json(
      { success: true, data: { ...row, linkedAt: row.linkedAt.toISOString() } },
      { status: 201 },
    )
  } catch (e) {
    return Response.json(
      { success: false, error: { code: "CONFLICT", message: "Link already exists" } },
      { status: 409 },
    )
  }
})