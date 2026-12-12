import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

export const offerSelect = {
  id: true,
  code: true,
  title: true,
  description: true,
  type: true,
  value: true,
  minOrderMinor: true,
  startsAt: true,
  endsAt: true,
  active: true,
  maxRedemptions: true,
  redemptionCount: true,
  createdAt: true,
} as const

export function listOffers(organizationId: string) {
  return prisma.offer.findMany({
    where: { organizationId },
    orderBy: [{ createdAt: "desc" }],
    select: offerSelect,
  })
}

export function findOffer(organizationId: string, offerId: string) {
  return prisma.offer.findFirst({
    where: { id: offerId, organizationId },
    select: offerSelect,
  })
}

export function findOfferByCode(organizationId: string, code: string) {
  return prisma.offer.findFirst({
    where: { organizationId, code },
    select: offerSelect,
  })
}

export function createOffer(
  organizationId: string,
  data: {
    code: string
    title: string
    description?: string
    type: "percent" | "fixed"
    value: number
    minOrderMinor: number
    startsAt: Date | null
    endsAt: Date | null
    active: boolean
    maxRedemptions: number | null
  },
) {
  return prisma.offer.create({
    data: { organizationId, ...data },
    select: offerSelect,
  })
}

export async function updateOffer(
  organizationId: string,
  offerId: string,
  data: Prisma.OfferUpdateManyMutationInput,
) {
  const result = await prisma.offer.updateMany({
    where: { id: offerId, organizationId },
    data,
  })
  if (result.count === 0) return null
  return findOffer(organizationId, offerId)
}

export async function deleteOffer(
  organizationId: string,
  offerId: string,
): Promise<number> {
  const result = await prisma.offer.deleteMany({
    where: { id: offerId, organizationId },
  })
  return result.count
}

export async function redeemOffer(
  tx: Prisma.TransactionClient,
  data: {
    organizationId: string
    offerId: string
    orderId: string
    amountMinor: number
  },
) {
  await tx.offerRedemption.create({ data })
  await tx.offer.updateMany({
    where: { id: data.offerId, organizationId: data.organizationId },
    data: { redemptionCount: { increment: 1 } },
  })
}
