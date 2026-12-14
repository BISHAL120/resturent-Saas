/**
 * Review contracts: guest submission + public listing + admin moderation.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const guestAuth = { kind: "guest" } as const

export const reviewOrderParams = z
  .object({ reference: z.string().min(1).max(40) })
  .strict()

export const reviewParams = z
  .object({ reviewId: z.string().min(1).max(64) })
  .strict()

export const submitReviewBody = z
  .object({
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().max(2000).optional(),
    visitorId: z.uuid().optional(),
  })
  .strict()

export const storefrontReviewsQuery = z
  .object({ limit: z.coerce.number().int().min(1).max(50).optional() })
  .strict()

export const listReviewsQuery = z
  .object({
    status: z.enum(["visible", "hidden"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

export const moderateReviewBody = z
  .object({ status: z.enum(["visible", "hidden"]) })
  .strict()

export const submitReviewContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/orders/[reference]/review",
  summary: "Leave one review for a completed guest order.",
  auth: guestAuth,
  params: reviewOrderParams,
  body: submitReviewBody,
  successStatus: 201,
  rateLimit: { limit: 10, windowMs: 60_000 },
  errors: [
    "TENANT_NOT_FOUND",
    "VALIDATION_ERROR",
    "NOT_FOUND",
    "STATE_CONFLICT",
    "RATE_LIMITED",
  ] as const,
  doc: {
    headers: {
      "x-order-token": "optional; required unless the visitorId matches the order",
    },
    body: { rating: 5, text: "Great food and quick service." },
    success: {
      success: true,
      data: {
        id: "rev_01HX",
        rating: 5,
        text: "Great food and quick service.",
        status: "visible",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    },
  },
}

export const storefrontReviewsContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/reviews",
  summary: "Read visible guest reviews and the average rating.",
  auth: guestAuth,
  query: storefrontReviewsQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: {
        average: 4.67,
        count: 3,
        items: [
          {
            id: "rev_01HX",
            rating: 5,
            text: "Great food and quick service.",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      },
    },
  },
}

export const listReviewsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/reviews",
  summary: "List guest reviews, including hidden ones.",
  auth: adminAuth,
  query: listReviewsQuery,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const moderateReviewContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/reviews/[reviewId]",
  summary: "Hide or unhide a guest review on the storefront.",
  auth: adminAuth,
  params: reviewParams,
  body: moderateReviewBody,
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "TENANT_NOT_FOUND",
    "VALIDATION_ERROR",
    "NOT_FOUND",
  ] as const,
}

export const contracts = [
  submitReviewContract,
  storefrontReviewsContract,
  listReviewsContract,
  moderateReviewContract,
] as const
