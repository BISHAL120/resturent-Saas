/**
 * Guest reviews.
 *
 * A review can only be written for a completed order, once, by the device that
 * placed it (tracking token) or the visitor linked to it. Storefront listings
 * show visible reviews only; admins moderate them.
 */
import { prisma } from "@/lib/prisma"
import { recordAudit } from "@/lib/platform/audit"
import type { ApiContext } from "@/lib/platform/auth"
import { AppError } from "@/lib/platform/errors"
import { orderTokenMatches } from "@/lib/platform/order-token"
import {
  afterCursor,
  decodeCursor,
  encodeCursor,
  limitFrom,
} from "@/lib/platform/pagination"

import {
  createReview,
  findOrderForReview,
  findReviewByOrder,
  listAdminReviews,
  listVisibleReviews,
  visibleReviewStats,
} from "./reviews.repository"

export type ReviewDto = {
  id: string
  rating: number
  text: string | null
  status: "visible" | "hidden"
  createdAt: Date
}

export type StorefrontReview = Omit<ReviewDto, "status">

export type AdminReview = ReviewDto & {
  orderReference: string
  customerName: string | null
  visitorId: string | null
}

export type ReviewPage = {
  items: AdminReview[]
  nextCursor: string | null
}

function toAdminReview(row: {
  id: string
  rating: number
  text: string | null
  status: "visible" | "hidden"
  createdAt: Date
  visitorId: string | null
  order: { publicReference: string }
  customer: { name: string | null } | null
}): AdminReview {
  return {
    id: row.id,
    rating: row.rating,
    text: row.text,
    status: row.status,
    createdAt: row.createdAt,
    orderReference: row.order.publicReference,
    customerName: row.customer?.name ?? null,
    visitorId: row.visitorId,
  }
}

export async function reviewForOrder(
  organizationId: string,
  orderId: string,
): Promise<ReviewDto | null> {
  return findReviewByOrder(organizationId, orderId)
}

export async function submitReview(
  ctx: ApiContext,
  reference: string,
  input: { rating: number; text?: string; visitorId?: string },
  orderToken: string | undefined,
): Promise<ReviewDto> {
  const order = await findOrderForReview(ctx.tenant.id, reference)
  if (!order) throw new AppError("NOT_FOUND", "Order not found.")

  const tokenOk = orderTokenMatches(order.guestTokenHash, orderToken)
  const visitorOk = Boolean(
    input.visitorId &&
      order.customer?.visitorId &&
      input.visitorId === order.customer.visitorId,
  )
  if (!tokenOk && !visitorOk) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }

  if (order.status !== "completed") {
    throw new AppError(
      "STATE_CONFLICT",
      "You can review an order after it is completed.",
    )
  }

  const existing = await findReviewByOrder(ctx.tenant.id, order.id)
  if (existing) {
    throw new AppError("STATE_CONFLICT", "You already reviewed this order.")
  }

  const text = input.text?.trim() ? input.text.trim() : null
  const review = await createReview({
    organizationId: ctx.tenant.id,
    branchId: order.branchId,
    orderId: order.id,
    customerId: order.customerId,
    visitorId: order.customer?.visitorId ?? input.visitorId ?? null,
    rating: input.rating,
    text,
  })

  return review
}

export async function getStorefrontReviews(
  ctx: ApiContext,
  limit?: number,
): Promise<{
  average: number | null
  count: number
  items: StorefrontReview[]
}> {
  const take = Math.min(Math.max(limit ?? 10, 1), 50)
  const [rows, stats] = await Promise.all([
    listVisibleReviews(ctx.tenant.id, take),
    visibleReviewStats(ctx.tenant.id),
  ])
  return {
    average:
      stats._avg.rating === null
        ? null
        : Math.round(stats._avg.rating * 100) / 100,
    count: stats._count._all,
    items: rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      text: row.text,
      createdAt: row.createdAt,
    })),
  }
}

export async function listReviewPage(
  ctx: ApiContext,
  filters: {
    status?: "visible" | "hidden"
    limit?: number
    cursor?: string
  },
): Promise<ReviewPage> {
  const limit = limitFrom(filters.limit)
  const cursor = decodeCursor(filters.cursor)
  const rows = await listAdminReviews(
    ctx.tenant.id,
    filters,
    limit + 1,
    afterCursor(cursor),
  )
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const last = page[page.length - 1]
  return {
    items: page.map(toAdminReview),
    nextCursor:
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null,
  }
}

export async function moderateReview(
  ctx: ApiContext,
  reviewId: string,
  status: "visible" | "hidden",
  requestId: string,
): Promise<AdminReview> {
  return prisma.$transaction(async (tx) => {
    const before = await tx.review.findFirst({
      where: { id: reviewId, organizationId: ctx.tenant.id },
      select: { status: true },
    })
    if (!before) throw new AppError("NOT_FOUND", "Review not found.")

    const result = await tx.review.updateMany({
      where: { id: reviewId, organizationId: ctx.tenant.id },
      data: { status },
    })
    if (result.count === 0) throw new AppError("NOT_FOUND", "Review not found.")

    await recordAudit(tx, {
      organizationId: ctx.tenant.id,
      actorId: ctx.user?.id ?? null,
      actorRole: ctx.member?.roles.join(",") ?? "Admin",
      action: "review.moderated",
      entityType: "Review",
      entityId: reviewId,
      before: { status: before.status },
      after: { status },
      requestId,
    })

    const updated = await tx.review.findFirstOrThrow({
      where: { id: reviewId, organizationId: ctx.tenant.id },
      select: {
        id: true,
        rating: true,
        text: true,
        status: true,
        createdAt: true,
        visitorId: true,
        order: { select: { publicReference: true } },
        customer: { select: { name: true } },
      },
    })
    return toAdminReview(updated)
  })
}
