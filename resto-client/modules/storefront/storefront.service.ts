/**
 * Storefront BFF: guest menu, quote, order and tracking.
 *
 * Tracking tokens are 24 random bytes, returned once, stored only as SHA-256.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  findIdempotentResponse,
  hashRequest,
  toJsonValue,
} from "@/lib/platform/idempotency"

import { getWaiterMenu, type CategoryDto } from "@/modules/catalog"
import { defaultBranchFor } from "@/modules/floor"
import {
  createStorefrontOrder,
  getGuestOrder,
  quoteStorefrontOrder,
  type OrderDto,
  type StorefrontQuote,
} from "@/modules/orders"
import { createGuestServiceRequest, type ServiceRequestDto } from "@/modules/service"
import { recordRedemption, resolveOffer, type ResolvedOffer } from "@/modules/offers"

export type StorefrontOrderResult = {
  order: OrderDto
  trackingToken: string
}

export type StorefrontOrderView = {
  order: OrderDto
  tableLabel: string | null
  timeline: Array<{ key: string; at: Date | null; done: boolean }>
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

function tokenMatches(storedHash: string | null, token: string | undefined): boolean {
  if (!storedHash || !token) return false
  const candidate = Buffer.from(hashToken(token), "hex")
  const stored = Buffer.from(storedHash, "hex")
  if (candidate.length !== stored.length) return false
  return timingSafeEqual(candidate, stored)
}

export async function getStorefrontMenu(ctx: ApiContext): Promise<{
  name: string
  currency: string
  primaryColor: string | null
  categories: CategoryDto[]
}> {
  const [branch, categories] = await Promise.all([
    defaultBranchFor(ctx.tenant.id),
    getWaiterMenu(ctx),
  ])
  return {
    name: ctx.tenant.name,
    currency: branch.currency,
    primaryColor: ctx.tenant.primaryColor,
    categories,
  }
}

export type StorefrontQuoteView = StorefrontQuote & {
  discountMinor: number
  offer: { code: string; title: string } | null
}

export async function quote(
  ctx: ApiContext,
  input: {
    tableId?: string
    items: Array<{ menuItemId: string; quantity: number }>
    offerCode?: string
  },
): Promise<StorefrontQuoteView> {
  const priced = await quoteStorefrontOrder(ctx, {
    tableId: input.tableId,
    items: input.items,
  })

  let discountMinor = 0
  let offer: { code: string; title: string } | null = null
  if (input.offerCode) {
    const resolved = await resolveOffer(
      ctx.tenant.id,
      input.offerCode,
      priced.subtotalMinor,
    )
    discountMinor = resolved.discountMinor
    offer = { code: resolved.offer.code, title: resolved.offer.title }
  }

  return {
    ...priced,
    totalMinor: Math.max(0, priced.totalMinor - discountMinor),
    discountMinor,
    offer,
  }
}

export async function placeOrder(
  ctx: ApiContext,
  input: {
    tableId?: string
    items: Array<{ menuItemId: string; quantity: number }>
    offerCode?: string
    guestName?: string
    guestPhone?: string
    note?: string
  },
  idempotencyKey: string | undefined,
  requestId: string,
): Promise<StorefrontOrderResult> {
  if (!idempotencyKey || idempotencyKey.length < 8) {
    throw new AppError(
      "VALIDATION_ERROR",
      "An Idempotency-Key header of at least 8 characters is required.",
      { headers: { "Idempotency-Key": "Required" } },
    )
  }

  const route = "POST /api/v1/storefront/orders"
  const requestHash = hashRequest(route, input)

  const existingResponse = await findIdempotentResponse(
    ctx.tenant.id,
    idempotencyKey,
    route,
  )
  if (existingResponse) {
    if (existingResponse.requestHash !== requestHash) {
      throw new AppError(
        "IDEMPOTENCY_CONFLICT",
        "This Idempotency-Key was used with a different request.",
      )
    }
    return existingResponse.responseJson as unknown as StorefrontOrderResult
  }

  const priced = await quoteStorefrontOrder(ctx, {
    tableId: input.tableId,
    items: input.items,
  })
  let resolved: ResolvedOffer | null = null
  if (input.offerCode) {
    resolved = await resolveOffer(ctx.tenant.id, input.offerCode, priced.subtotalMinor)
  }
  const discountMinor = resolved?.discountMinor ?? 0

  const trackingToken = randomBytes(24).toString("hex")
  const tokenHash = hashToken(trackingToken)

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.idempotencyKey.findUnique({
        where: {
          organizationId_key_route: {
            organizationId: ctx.tenant.id,
            key: idempotencyKey,
            route,
          },
        },
        select: { requestHash: true, responseJson: true },
      })
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new AppError(
            "IDEMPOTENCY_CONFLICT",
            "This Idempotency-Key was used with a different request.",
          )
        }
        return existing.responseJson as unknown as StorefrontOrderResult
      }

      const order = await createStorefrontOrder(
        ctx,
        { ...input, discountMinor },
        tokenHash,
        requestId,
        tx,
      )

      if (resolved) {
        await recordRedemption(tx, {
          organizationId: ctx.tenant.id,
          offerId: resolved.offer.id,
          orderId: order.id,
          amountMinor: discountMinor,
        })
      }

      const result: StorefrontOrderResult = { order, trackingToken }

      await tx.idempotencyKey.create({
        data: {
          organizationId: ctx.tenant.id,
          key: idempotencyKey,
          route,
          requestHash,
          responseJson: toJsonValue(result),
          expiresAt: new Date(Date.now() + 24 * 3600_000),
        },
      })
      return result
    })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.idempotencyKey.findUnique({
        where: {
          organizationId_key_route: {
            organizationId: ctx.tenant.id,
            key: idempotencyKey,
            route,
          },
        },
        select: { requestHash: true, responseJson: true },
      })
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new AppError(
            "IDEMPOTENCY_CONFLICT",
            "This Idempotency-Key was used with a different request.",
          )
        }
        return existing.responseJson as unknown as StorefrontOrderResult
      }
    }
    throw error
  }
}

export async function trackOrder(
  ctx: ApiContext,
  reference: string,
  token: string | undefined,
): Promise<StorefrontOrderView> {
  const row = await getGuestOrder(ctx.tenant.id, reference)
  if (!row || !tokenMatches(row.guestTokenHash, token)) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }

  const { guestTokenHash: _hash, tableSession, branchId: _branch, ...order } = row
  const timeline = (
    [
      ["placed", order.placedAt],
      ["accepted", order.acceptedAt],
      ["ready", order.readyAt],
      ["served", order.servedAt],
      ["completed", order.completedAt],
    ] as const
  ).map(([key, at]) => ({ key, at, done: Boolean(at) }))

  return {
    order: order as OrderDto,
    tableLabel: tableSession?.table.label ?? null,
    timeline,
  }
}

export async function callWaiter(
  ctx: ApiContext,
  reference: string,
  token: string | undefined,
  input: { type: "water" | "bill" | "assistance" | "cutlery"; note?: string },
): Promise<ServiceRequestDto> {
  const row = await getGuestOrder(ctx.tenant.id, reference)
  if (!row || !tokenMatches(row.guestTokenHash, token)) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }

  return createGuestServiceRequest({
    organizationId: ctx.tenant.id,
    branchId: row.branchId,
    tableId: row.tableSession?.tableId,
    tableSessionId: row.tableSessionId ?? undefined,
    orderId: row.id,
    type: input.type,
    note: input.note,
  })
}