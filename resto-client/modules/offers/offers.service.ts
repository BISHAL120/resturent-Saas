/**
 * Offers: admin CRUD plus server-side validation used by the storefront.
 */
import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"

import {
  createOffer,
  deleteOffer,
  findOffer,
  findOfferByCode,
  listOffers,
  offerSelect,
  redeemOffer,
  updateOffer,
} from "./offers.repository"
import { discountFor, isOfferActive, validateOffer } from "./offers.rules"

export type OfferDto = {
  id: string
  code: string
  title: string
  description: string | null
  type: string
  value: number
  minOrderMinor: number
  startsAt: Date | null
  endsAt: Date | null
  active: boolean
  maxRedemptions: number | null
  redemptionCount: number
}

function actorRole(ctx: ApiContext): string {
  return ctx.member?.roles.join(",") ?? "Admin"
}

function parseDate(value: string | null | undefined, field: string): Date | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid date.", {
      fields: { [field]: "Use an ISO date-time." },
    })
  }
  return date
}

export async function getOffers(ctx: ApiContext): Promise<OfferDto[]> {
  return listOffers(ctx.tenant.id)
}

export async function addOffer(
  ctx: ApiContext,
  input: {
    code: string
    title: string
    description?: string
    type: "percent" | "fixed"
    value: number
    minOrderMinor?: number
    startsAt?: string | null
    endsAt?: string | null
    active?: boolean
    maxRedemptions?: number | null
  },
  requestId: string,
): Promise<OfferDto> {
  const startsAt = parseDate(input.startsAt, "startsAt")
  const endsAt = parseDate(input.endsAt, "endsAt")
  if (startsAt && endsAt && startsAt >= endsAt) {
    throw new AppError("VALIDATION_ERROR", "The end must be after the start.", {
      fields: { endsAt: "Choose a later end time." },
    })
  }

  return prisma.$transaction(async (tx) => {
    const created = await createOffer(ctx.tenant.id, {
      code: input.code.toUpperCase(),
      title: input.title,
      description: input.description,
      type: input.type,
      value: input.value,
      minOrderMinor: input.minOrderMinor ?? 0,
      startsAt,
      endsAt,
      active: input.active ?? true,
      maxRedemptions: input.maxRedemptions ?? null,
    })
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "offer.created",
      entityType: "Offer",
      entityId: created.id,
      after: { code: created.code, type: created.type, value: created.value },
      requestId,
    })
    return created
  })
}

export async function editOffer(
  ctx: ApiContext,
  offerId: string,
  input: {
    code?: string
    title?: string
    description?: string
    type?: "percent" | "fixed"
    value?: number
    minOrderMinor?: number
    startsAt?: string | null
    endsAt?: string | null
    active?: boolean
    maxRedemptions?: number | null
  },
  requestId: string,
): Promise<OfferDto> {
  const before = await findOffer(ctx.tenant.id, offerId)
  if (!before) throw new AppError("NOT_FOUND", "Offer not found.")

  const { startsAt, endsAt, code, ...rest } = input
  const data = {
    ...rest,
    ...(code ? { code: code.toUpperCase() } : {}),
    ...(startsAt !== undefined ? { startsAt: parseDate(startsAt, "startsAt") } : {}),
    ...(endsAt !== undefined ? { endsAt: parseDate(endsAt, "endsAt") } : {}),
  }

  return prisma.$transaction(async (tx) => {
    const after = await updateOffer(ctx.tenant.id, offerId, data)
    if (!after) throw new AppError("NOT_FOUND", "Offer not found.")
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "offer.updated",
      entityType: "Offer",
      entityId: offerId,
      before,
      after: data,
      requestId,
    })
    return after
  })
}

export async function removeOffer(
  ctx: ApiContext,
  offerId: string,
  requestId: string,
): Promise<{ deleted: true }> {
  const before = await findOffer(ctx.tenant.id, offerId)
  if (!before) throw new AppError("NOT_FOUND", "Offer not found.")

  await prisma.$transaction(async (tx) => {
    await deleteOffer(ctx.tenant.id, offerId)
    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: actorRole(ctx),
      action: "offer.deleted",
      entityType: "Offer",
      entityId: offerId,
      before,
      requestId,
    })
  })
  return { deleted: true }
}

export async function getActiveOffers(ctx: ApiContext): Promise<OfferDto[]> {
  const offers = await listOffers(ctx.tenant.id)
  const now = new Date()
  return offers.filter((offer) => isOfferActive(offer, now))
}

export type ResolvedOffer = { offer: OfferDto; discountMinor: number }

/** Validate a code against a subtotal; throws VALIDATION_ERROR when invalid. */
export async function resolveOffer(
  organizationId: string,
  code: string,
  subtotalMinor: number,
  now = new Date(),
): Promise<ResolvedOffer> {
  const offer = await findOfferByCode(organizationId, code.trim().toUpperCase())
  if (!offer) {
    throw new AppError("VALIDATION_ERROR", "That offer code is not valid.", {
      fields: { offerCode: "Check the code and try again." },
    })
  }
  const result = validateOffer(offer, subtotalMinor, now)
  if (!result.ok) {
    throw new AppError("VALIDATION_ERROR", result.reason, {
      fields: { offerCode: result.reason },
    })
  }
  return { offer, discountMinor: discountFor(offer.type, offer.value, subtotalMinor) }
}

export async function recordRedemption(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string
    offerId: string
    orderId: string
    amountMinor: number
  },
): Promise<void> {
  await redeemOffer(tx, { ...input })
}

export { offerSelect }