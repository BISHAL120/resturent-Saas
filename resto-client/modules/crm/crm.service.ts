import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import { findCustomer, listCustomers, updateCustomer } from "./crm.repository"

export type CustomerDto = {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  notes: string | null
  marketingOptIn: boolean
  totalSpentMinor: number
  visitCount: number
  lastVisitAt: Date | null
  createdAt: Date
}

export type CustomerPage = { items: CustomerDto[]; nextCursor: string | null }

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Admin"
}

export async function listCustomerPage(
  ctx: ApiContext,
  filters: { q?: string; limit?: number; cursor?: string },
): Promise<CustomerPage> {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listCustomers(ctx.tenant.id, filters.q, limit + 1, afterCursor(cursor))
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page[page.length - 1]
  return {
    items: page,
    nextCursor:
      hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
  }
}

export async function getCustomer(
  ctx: ApiContext,
  customerId: string,
): Promise<CustomerDto> {
  const customer = await findCustomer(ctx.tenant.id, customerId)
  if (!customer) throw new AppError("NOT_FOUND", "Customer not found.")
  return customer
}

export async function editCustomer(
  ctx: ApiContext,
  customerId: string,
  input: {
    name?: string
    phone?: string
    email?: string
    notes?: string
    marketingOptIn?: boolean
  },
  requestId: string,
): Promise<CustomerDto> {
  const before = await findCustomer(ctx.tenant.id, customerId)
  if (!before) throw new AppError("NOT_FOUND", "Customer not found.")

  return prisma.$transaction(async (tx) => {
    const after = await updateCustomer(ctx.tenant.id, customerId, input)
    if (!after) throw new AppError("NOT_FOUND", "Customer not found.")

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "customer.updated",
      entityType: "Customer",
      entityId: customerId,
      before,
      after: input,
      requestId,
    })
    return after
  })
}
