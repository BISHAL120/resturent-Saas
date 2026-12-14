/**
 * Storefront BFF: guest menu, quote, order and tracking.
 *
 * Tracking tokens are 24 random bytes, returned once, stored only as SHA-256.
 */
import { randomBytes } from "node:crypto"

import { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import {
  findIdempotentResponse,
  hashRequest,
  toJsonValue,
} from "@/lib/platform/idempotency"
import { hashOrderToken, orderTokenMatches } from "@/lib/platform/order-token"

import { getWaiterMenu, type CategoryDto } from "@/modules/catalog"
import {
  findCustomerByVisitor,
  findCustomerContactByVisitor,
  linkGuestCustomer,
  orderTokenBelongsToCustomer,
} from "@/modules/crm"
import {
  defaultBranchFor,
  defaultBranchProfileFor,
  type BranchDto,
} from "@/modules/floor"
import {
  quoteLoyaltyRedemption,
  redeemLoyaltyInTx,
  reserveLoyaltyRedemption,
} from "@/modules/loyalty"
import { notifyGuest } from "@/modules/messaging"
import {
  createStorefrontOrder,
  getGuestOrder,
  getGuestOrderHistory,
  publishOrderCreated,
  quoteStorefrontOrder,
  type GuestOrderHistoryPage,
  type OrderDto,
  type StorefrontQuote,
} from "@/modules/orders"
import { reviewForOrder, type ReviewDto } from "@/modules/reviews"
import { createGuestServiceRequest, type ServiceRequestDto } from "@/modules/service"
import { recordRedemption, resolveOffer, type ResolvedOffer } from "@/modules/offers"
import type { DeliveryAddress } from "@/modules/orders/orders.delivery"

import { computeOpenStatus, type OpenStatus } from "./storefront.rules"

export type StorefrontOrderResult = {
  order: OrderDto
  trackingToken: string
}

export type StorefrontOrderView = {
  order: OrderDto
  tableLabel: string | null
  timeline: Array<{ key: string; at: Date | null; done: boolean }>
  deliveryEtaMinutes: number | null
  review: ReviewDto | null
}

function tokenMatches(storedHash: string | null, token: string | undefined): boolean {
  return orderTokenMatches(storedHash, token)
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

export type StorefrontBranchView = {
  id: string
  name: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
  logoUrl: string | null
  bannerUrl: string | null
  timezone: string
  currency: string
  openingHours: BranchDto["openingHours"]
  socialLinks: BranchDto["socialLinks"]
  acceptingOrders: boolean
  deliveryEnabled: boolean
  deliveryFeeMinor: number
  deliveryFreeAboveMinor: number | null
  deliveryMinOrderMinor: number
  deliveryEtaMinutes: number | null
  status: OpenStatus
}

export async function getStorefrontBranch(
  ctx: ApiContext,
): Promise<StorefrontBranchView> {
  const branch = await defaultBranchProfileFor(ctx.tenant.id)
  const status = computeOpenStatus({
    now: new Date(),
    timeZone: branch.timezone,
    hours: branch.openingHours,
    acceptingOrders: branch.acceptingOrders,
  })
  return {
    id: branch.id,
    name: branch.name,
    description: branch.description,
    address: branch.address,
    phone: branch.phone,
    email: branch.email,
    logoUrl: branch.logoUrl,
    bannerUrl: branch.bannerUrl,
    timezone: branch.timezone,
    currency: branch.currency,
    openingHours: branch.openingHours,
    socialLinks: branch.socialLinks,
    acceptingOrders: branch.acceptingOrders,
    deliveryEnabled: branch.deliveryEnabled,
    deliveryFeeMinor: branch.deliveryFeeMinor,
    deliveryFreeAboveMinor: branch.deliveryFreeAboveMinor,
    deliveryMinOrderMinor: branch.deliveryMinOrderMinor,
    deliveryEtaMinutes: branch.deliveryEtaMinutes,
    status,
  }
}

export type StorefrontQuoteView = StorefrontQuote & {
  discountMinor: number
  loyaltyDiscountMinor: number
  offer: { code: string; title: string } | null
}

export async function quote(
  ctx: ApiContext,
  input: {
    tableId?: string
    channel?: "dine_in" | "takeaway" | "delivery"
    items: Array<{ menuItemId: string; quantity: number }>
    offerCode?: string
    visitorId?: string
    redeemLoyalty?: boolean
  },
): Promise<StorefrontQuoteView> {
  const priced = await quoteStorefrontOrder(ctx, {
    tableId: input.tableId,
    channel: input.channel,
    items: input.items,
  })

  let offerDiscountMinor = 0
  let offer: { code: string; title: string } | null = null
  if (input.offerCode) {
    const resolved = await resolveOffer(
      ctx.tenant.id,
      input.offerCode,
      priced.subtotalMinor,
    )
    offerDiscountMinor = resolved.discountMinor
    offer = { code: resolved.offer.code, title: resolved.offer.title }
  }

  let loyaltyDiscountMinor = 0
  if (input.redeemLoyalty) {
    if (!input.visitorId) {
      throw new AppError(
        "VALIDATION_ERROR",
        "A recognised guest is required to redeem a loyalty reward.",
        { fields: { redeemLoyalty: "Add contact details or order once first." } },
      )
    }
    loyaltyDiscountMinor = (
      await quoteLoyaltyRedemption(
        ctx.tenant.id,
        input.visitorId,
        priced.subtotalMinor,
      )
    ).discountMinor
  }

  const discountMinor = Math.min(
    priced.subtotalMinor,
    offerDiscountMinor + loyaltyDiscountMinor,
  )

  return {
    ...priced,
    totalMinor: Math.max(0, priced.totalMinor - discountMinor),
    discountMinor,
    loyaltyDiscountMinor,
    offer,
  }
}

export async function placeOrder(
  ctx: ApiContext,
  input: {
    channel?: "dine_in" | "takeaway" | "delivery"
    tableId?: string
    qrToken?: string
    items: Array<{ menuItemId: string; quantity: number }>
    offerCode?: string
    visitorId?: string
    redeemLoyalty?: boolean
    guestName?: string
    guestPhone?: string
    guestEmail?: string
    note?: string
    deliveryAddress?: DeliveryAddress
    deliveryInstructions?: string
  },
  idempotencyKey: string | undefined,
  requestId: string,
): Promise<StorefrontOrderResult> {
  // Fulfilment policy: the guest flow opens a table session from a scanned
  // table, so a guest dine-in order always needs one. Takeaway stays tableless.
  // Staff walk-in dine-in orders use the waiter/table flow instead, which seats
  // a table before creating the order.
  if (input.channel === "takeaway" && input.tableId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Takeaway orders cannot include a table.",
      { fields: { tableId: "Remove the table for takeaway orders." } },
    )
  }
  if (input.channel === "dine_in" && !input.tableId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Dine-in orders need a table. Scan the table QR code or choose takeaway.",
      { fields: { channel: "Dine-in requires a table." } },
    )
  }
  if (input.channel === "delivery" && input.tableId) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Delivery orders cannot include a table.",
      { fields: { tableId: "Remove the table for delivery orders." } },
    )
  }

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
    channel: input.channel,
    items: input.items,
  })
  let resolved: ResolvedOffer | null = null
  if (input.offerCode) {
    resolved = await resolveOffer(ctx.tenant.id, input.offerCode, priced.subtotalMinor)
  }

  const trackingToken = randomBytes(24).toString("hex")
  const tokenHash = hashOrderToken(trackingToken)

  let created = false
  let placed: StorefrontOrderResult

  try {
    placed = await prisma.$transaction(async (tx) => {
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

      const customer = input.visitorId
        ? await linkGuestCustomer(tx, {
            organizationId: ctx.tenant.id,
            visitorId: input.visitorId,
            name: input.guestName,
            phone: input.guestPhone,
            email: input.guestEmail,
          })
        : null

      let loyaltyDiscountMinor = 0
      if (input.redeemLoyalty) {
        if (!customer) {
          throw new AppError(
            "VALIDATION_ERROR",
            "A recognised guest is required to redeem a loyalty reward.",
            { fields: { redeemLoyalty: "Order once to start earning stamps." } },
          )
        }
        loyaltyDiscountMinor = await reserveLoyaltyRedemption(
          tx,
          ctx.tenant.id,
          customer.id,
          priced.subtotalMinor,
        )
      }

      const discountMinor = Math.min(
        priced.subtotalMinor,
        (resolved?.discountMinor ?? 0) + loyaltyDiscountMinor,
      )

      const order = await createStorefrontOrder(
        ctx,
        { ...input, customerId: customer?.id ?? null, discountMinor },
        tokenHash,
        requestId,
        tx,
      )

      if (resolved) {
        await recordRedemption(tx, {
          organizationId: ctx.tenant.id,
          offerId: resolved.offer.id,
          orderId: order.id,
          amountMinor: resolved.discountMinor,
        })
      }

      if (loyaltyDiscountMinor > 0 && customer) {
        await redeemLoyaltyInTx(tx, {
          organizationId: ctx.tenant.id,
          customerId: customer.id,
          orderId: order.id,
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
      created = true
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

  if (created) {
    publishOrderCreated(ctx.tenant.id, placed.order)
    void notifyGuest({
      organizationId: ctx.tenant.id,
      event: "order-confirmation:" + placed.order.id,
      template: "order_confirmation",
      orderId: placed.order.id,
      contact: {
        name: input.guestName,
        phone: input.guestPhone,
        email: input.guestEmail,
      },
      data: {
        reference: placed.order.publicReference,
        totalMinor: placed.order.totalMinor,
        currency: placed.order.currency,
        channel: placed.order.channel,
      },
    })
  }
  return placed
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

  const { guestTokenHash: _hash, tableSession, ...order } = row
  const branchId = row.branchId
  const steps: Array<readonly [string, Date | null]> =
    order.channel === "delivery"
      ? [
          ["placed", order.placedAt],
          ["accepted", order.acceptedAt],
          ["ready", order.readyAt],
          ["out_for_delivery", order.deliveryOutForDeliveryAt],
          ["delivered", order.deliveryDeliveredAt],
        ]
      : [
          ["placed", order.placedAt],
          ["accepted", order.acceptedAt],
          ["ready", order.readyAt],
          ["served", order.servedAt],
          ["completed", order.completedAt],
        ]
  const timeline = steps.map(([key, at]) => ({
    key,
    at,
    done: Boolean(at),
  }))

  const [branch, review] = await Promise.all([
    order.channel === "delivery"
      ? prisma.branch.findFirst({
          where: { id: branchId, organizationId: ctx.tenant.id },
          select: { deliveryEtaMinutes: true },
        })
      : Promise.resolve(null),
    reviewForOrder(ctx.tenant.id, order.id),
  ])

  return {
    order: order as OrderDto,
    tableLabel: tableSession?.table.label ?? null,
    timeline,
    deliveryEtaMinutes: branch?.deliveryEtaMinutes ?? null,
    review,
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

const LOYALTY_TARGET_VISITS = 5

/**
 * Non-sensitive guest profile summary.
 *
 * A visitorId is only a browser-scoped pseudonym, so this response never
 * includes phone, email or order references. An optional order tracking token
 * (for an order already linked to the visitor) marks the caller as verified,
 * but even then the payload stays limited to recognition/loyalty fields.
 */
export type GuestProfileSummary = {
  visitorId: string
  known: boolean
  displayName: string | null
  visitCount: number
  loyalty: { visits: number; target: number; remaining: number }
  verified: boolean
}

function guestSummary(
  visitorId: string,
  customer: { name: string | null; visitCount: number } | null,
  verified: boolean,
): GuestProfileSummary {
  const visits = customer?.visitCount ?? 0
  return {
    visitorId,
    known: Boolean(customer),
    displayName: customer?.name ?? null,
    visitCount: visits,
    loyalty: {
      visits,
      target: LOYALTY_TARGET_VISITS,
      remaining: Math.max(0, LOYALTY_TARGET_VISITS - visits),
    },
    verified,
  }
}

export async function guestProfile(
  ctx: ApiContext,
  visitorId: string,
  orderToken: string | undefined,
): Promise<GuestProfileSummary> {
  const customer = await findCustomerByVisitor(ctx.tenant.id, visitorId)
  if (!customer) return guestSummary(visitorId, null, false)

  const verified = orderToken
    ? await orderTokenBelongsToCustomer(
        ctx.tenant.id,
        customer.id,
        hashOrderToken(orderToken),
      )
    : false

  return guestSummary(visitorId, customer, verified)
}

export async function attachGuestContact(
  ctx: ApiContext,
  input: {
    visitorId: string
    name?: string
    phone?: string
    email?: string
  },
): Promise<GuestProfileSummary> {
  const hasContact = Boolean(
    input.name?.trim() || input.phone?.trim() || input.email?.trim(),
  )
  if (!hasContact) return guestProfile(ctx, input.visitorId, undefined)

  const customer = await prisma.$transaction((tx) =>
    linkGuestCustomer(tx, {
      organizationId: ctx.tenant.id,
      visitorId: input.visitorId,
      name: input.name,
      phone: input.phone,
      email: input.email,
    }),
  )
  return guestSummary(input.visitorId, customer, false)
}

export function guestOrderHistory(
  ctx: ApiContext,
  visitorId: string,
  filters: { limit?: number; cursor?: string },
): Promise<GuestOrderHistoryPage> {
  return getGuestOrderHistory(ctx.tenant.id, visitorId, filters)
}

export type GuestContactView = {
  visitorId: string
  unlocked: boolean
  name: string | null
  phone: string | null
  email: string | null
  visitCount: number
}

/**
 * Contact details for the profile page. Unlike the summary endpoint this can
 * return PII, so it requires a tracking token for one of the visitor's orders.
 */
export async function guestProfileContact(
  ctx: ApiContext,
  visitorId: string,
  orderToken: string | undefined,
): Promise<GuestContactView> {
  const customer = await findCustomerContactByVisitor(ctx.tenant.id, visitorId)
  const locked: GuestContactView = {
    visitorId,
    unlocked: false,
    name: null,
    phone: null,
    email: null,
    visitCount: customer?.visitCount ?? 0,
  }
  if (!customer || !orderToken) return locked

  const verified = await orderTokenBelongsToCustomer(
    ctx.tenant.id,
    customer.id,
    hashOrderToken(orderToken),
  )
  if (!verified) return locked

  return {
    visitorId,
    unlocked: true,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    visitCount: customer.visitCount,
  }
}