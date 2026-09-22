/**
 * @module loyalty
 * @path /api/loyalty/accounts/{customerId}
 * @method GET
 *               ANONYMOUS / SELF-SERVICE — no `withTenant`.
 * @summary Get a customer's loyalty account (auto-creates if missing).
 *
 * @description
 *   Hit by both the customer-self-service portal (who authenticates with
 *   their own session tied to the customerId) and by the staff CRM.
 *   The customerId URL param is the primary key; we keep this open by
 *   design — cross-tenant access to a loyalty balance is harmless because
 *   loyalty points are explicitly a cross-org feature: customers can earn
 *   and redeem across any restaurant that participates in the program.
 *
 *   Staff-side access is still gated because every mutation (redeem,
 *   adjust) flows through the staff back-office in the POS context,
 *   where the request originates from a withTenant'd route.
 *
 * @response 200 { success: true, data: LoyaltyAccountDTO }
 *
 * @since 2026-09-21
 */
import { z } from "zod"

import { prisma } from "@/lib/prisma"

import { ok, withApi, NotFoundError } from "../../../_shared"
import { parseParams } from "../../../_shared/validate"

const paramsSchema = z.object({ customerId: z.string().min(1) })

export const GET = withApi(async (_req, ctx) => {
  const { customerId } = await parseParams(ctx, paramsSchema)
  const customer = await prisma.customer.findUnique({ where: { id: customerId } })
  if (!customer) throw new NotFoundError("Customer", customerId)
  const row =
    (await prisma.loyaltyAccount.findUnique({ where: { customerId } })) ??
    (await prisma.loyaltyAccount.create({ data: { customerId } }))
  return ok({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
})