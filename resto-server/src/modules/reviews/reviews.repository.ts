import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

const reviewSelect = {
  id: true,
  rating: true,
  text: true,
  status: true,
  createdAt: true,
} as const

export function findOrderForReview(
  organizationId: string,
  reference: string,
) {
  return prisma.order.findFirst({
    where: { organizationId, publicReference: reference },
    select: {
      id: true,
      branchId: true,
      status: true,
      customerId: true,
      guestTokenHash: true,
      customer: { select: { visitorId: true, name: true } },
    },
  })
}

export function findReviewByOrder(
  organizationId: string,
  orderId: string,
) {
  return prisma.review.findFirst({
    where: { organizationId, orderId },
    select: reviewSelect,
  })
}

export function createReview(
  data: {
    organizationId: string
    branchId: string
    orderId: string
    customerId: string | null
    visitorId: string | null
    rating: number
    text: string | null
  },
) {
  return prisma.review.create({ data, select: reviewSelect })
}

export function listVisibleReviews(
  organizationId: string,
  take: number,
) {
  return prisma.review.findMany({
    where: { organizationId, status: "visible" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: reviewSelect,
  })
}

export function visibleReviewStats(organizationId: string) {
  return prisma.review.aggregate({
    where: { organizationId, status: "visible" },
    _avg: { rating: true },
    _count: { _all: true },
  })
}

export function listAdminReviews(
  organizationId: string,
  filters: { status?: "visible" | "hidden" },
  take: number,
  cursorWhere: Prisma.ReviewWhereInput,
) {
  return prisma.review.findMany({
    where: {
      organizationId,
      ...(filters.status ? { status: filters.status } : {}),
      ...cursorWhere,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      ...reviewSelect,
      visitorId: true,
      order: { select: { publicReference: true } },
      customer: { select: { name: true } },
    },
  })
}

export function findAdminReview(organizationId: string, reviewId: string) {
  return prisma.review.findFirst({
    where: { id: reviewId, organizationId },
    select: {
      ...reviewSelect,
      visitorId: true,
      order: { select: { publicReference: true } },
      customer: { select: { name: true } },
    },
  })
}

export async function updateReviewStatus(
  organizationId: string,
  reviewId: string,
  status: "visible" | "hidden",
) {
  const result = await prisma.review.updateMany({
    where: { id: reviewId, organizationId },
    data: { status },
  })
  if (result.count === 0) return null
  return findAdminReview(organizationId, reviewId)
}
