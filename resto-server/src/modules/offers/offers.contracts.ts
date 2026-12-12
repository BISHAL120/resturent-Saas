/**
 * Offer contracts (admin CRUD + guest listing).
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const guestAuth = { kind: "guest" } as const

export const offerParams = z
  .object({ offerId: z.string().min(1).max(64) })
  .strict()

const offerFields = {
  code: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and dashes only."),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  type: z.enum(["percent", "fixed"]),
  value: z.number().int().min(0).max(100_000),
  minOrderMinor: z.number().int().min(0).max(10_000_000).optional(),
  startsAt: z.string().trim().min(1).nullable().optional(),
  endsAt: z.string().trim().min(1).nullable().optional(),
  active: z.boolean().optional(),
  maxRedemptions: z.number().int().min(1).max(1_000_000).nullable().optional(),
}

export const createOfferBody = z
  .object(offerFields)
  .strict()
  .refine(
    (value) => value.type !== "percent" || value.value <= 100,
    { message: "Percent offers must be between 0 and 100.", path: ["value"] },
  )

export const updateOfferBody = z
  .object({
    ...offerFields,
    code: offerFields.code.optional(),
    title: offerFields.title.optional(),
    type: offerFields.type.optional(),
    value: offerFields.value.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listOffersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/offers",
  summary: "List offers with redemption counts.",
  auth: adminAuth,
  errors,
}

export const createOfferContract = {
  method: "POST" as const,
  path: "/api/v1/admin/offers",
  summary: "Create an offer (code is unique per workspace).",
  auth: adminAuth,
  body: createOfferBody,
  successStatus: 201,
  errors: [...errors, "VALIDATION_ERROR", "DUPLICATE"] as const,
}

export const updateOfferContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/offers/[offerId]",
  summary: "Update an offer's window, value or limits.",
  auth: adminAuth,
  params: offerParams,
  body: updateOfferBody,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const deleteOfferContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/offers/[offerId]",
  summary: "Delete an offer (past redemptions keep their snapshot amount).",
  auth: adminAuth,
  params: offerParams,
  errors: [...errors, "NOT_FOUND"] as const,
}

export const storefrontOffersContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/offers",
  summary: "Public list of currently available offers.",
  auth: guestAuth,
  errors: ["TENANT_NOT_FOUND"] as const,
}

export const contracts = [
  listOffersContract,
  createOfferContract,
  updateOfferContract,
  deleteOfferContract,
  storefrontOffersContract,
] as const
