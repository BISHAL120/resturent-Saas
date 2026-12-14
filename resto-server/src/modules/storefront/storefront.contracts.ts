/**
 * Storefront (guest) contracts. Guest auth = tenant host, no session.
 */
import { z } from "zod"

import { deliveryAddressSchema } from "@/modules/orders/orders.delivery"

const guestAuth = { kind: "guest" } as const

/**
 * Contracts are imported by the docs generator before env validation runs, so
 * read the two guest limits directly with a safe fallback instead of `env()`.
 */
function limitFromEnv(name: string, fallback: number): number {
  const parsed = Number(process.env[name])
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10_000
    ? parsed
    : fallback
}

const GUEST_QUOTE_RATE_LIMIT = limitFromEnv("GUEST_QUOTE_RATE_LIMIT", 30)
const GUEST_ORDER_RATE_LIMIT = limitFromEnv("GUEST_ORDER_RATE_LIMIT", 10)

const guestItems = z
  .array(
    z
      .object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      })
      .strict(),
  )
  .min(1)
  .max(100)

// visitorId travels in the JSON body (like guestName/guestPhone) instead of a
// header: it is part of the idempotent request payload, so replaying the same
// order key with a different visitor is correctly rejected.
export const quoteBody = z
  .object({
    tableId: z.string().min(1).max(64).optional(),
    channel: z.enum(["dine_in", "takeaway", "delivery"]).optional(),
    offerCode: z.string().trim().min(1).max(24).optional(),
    visitorId: z.uuid().optional(),
    redeemLoyalty: z.boolean().optional(),
    items: guestItems,
  })
  .strict()

export const createGuestOrderBody = z
  .object({
    channel: z.enum(["dine_in", "takeaway", "delivery"]).optional(),
    tableId: z.string().min(1).max(64).optional(),
    qrToken: z.string().min(1).max(2048).optional(),
    offerCode: z.string().trim().min(1).max(24).optional(),
    visitorId: z.uuid().optional(),
    redeemLoyalty: z.boolean().optional(),
    items: guestItems,
    guestName: z.string().trim().max(100).optional(),
    guestPhone: z.string().trim().max(30).optional(),
    guestEmail: z.email().max(254).optional(),
    note: z.string().trim().max(500).optional(),
    deliveryAddress: deliveryAddressSchema.optional(),
    deliveryInstructions: z.string().trim().max(500).optional(),
  })
  .strict()

export const guestProfileQuery = z
  .object({ visitorId: z.uuid() })
  .strict()

export const guestOrderHistoryQuery = z
  .object({
    visitorId: z.uuid(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

export const guestProfileContactBody = z
  .object({
    visitorId: z.uuid(),
    name: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(30).optional(),
    email: z.email().max(254).optional(),
  })
  .strict()

export const guestServiceRequestBody = z
  .object({
    type: z.enum(["water", "bill", "assistance", "cutlery"]),
    note: z.string().trim().max(200).optional(),
  })
  .strict()

export const referenceParams = z
  .object({ reference: z.string().min(1).max(40) })
  .strict()

const guestErrors = ["TENANT_NOT_FOUND", "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const

export const storefrontMenuContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/menu",
  summary: "Read the guest menu (active categories, available items).",
  auth: guestAuth,
  errors: ["TENANT_NOT_FOUND"] as const,
}

export const storefrontBranchContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/branch",
  summary:
    "Read the branch profile (contact, hours, links) with its live open/closed status.",
  auth: guestAuth,
  errors: ["TENANT_NOT_FOUND"] as const,
  doc: {
    success: {
      success: true,
      data: {
        id: "br_01HX",
        name: "Acme Bistro - Main",
        description: "Seasonal neighbourhood bistro.",
        address: "12 Main Street, Springfield",
        phone: "+15550100",
        email: "hello@acme.test",
        logoUrl: null,
        bannerUrl: null,
        timezone: "America/Los_Angeles",
        currency: "USD",
        openingHours: { mon: { open: "09:00", close: "22:00" } },
        socialLinks: { instagram: "https://instagram.com/acme" },
        acceptingOrders: true,
        deliveryEnabled: true,
        deliveryFeeMinor: 300,
        deliveryFreeAboveMinor: 3000,
        deliveryMinOrderMinor: 1000,
        deliveryEtaMinutes: 30,
        status: {
          isOpen: true,
          status: "open",
          reason: "accepting_orders",
          nextOpenAt: null,
          today: { open: "09:00", close: "22:00" },
        },
      },
    },
  },
}

export const storefrontQuoteContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/quote",
  summary: "Price a cart without creating an order.",
  auth: guestAuth,
  body: quoteBody,
  rateLimit: { limit: GUEST_QUOTE_RATE_LIMIT, windowMs: 60_000 },
  errors: guestErrors,
  doc: {
    body: {
      channel: "delivery",
      items: [{ menuItemId: "mi_01HX", quantity: 2 }],
    },
    success: {
      success: true,
      data: {
        branchId: "br_01HX",
        currency: "USD",
        subtotalMinor: 2000,
        taxMinor: 165,
        serviceChargeMinor: 0,
        deliveryFeeMinor: 300,
        totalMinor: 2465,
        deliveryEnabled: true,
        deliveryMinOrderMinor: 1000,
        deliveryFreeAboveMinor: 3000,
        deliveryEtaMinutes: 30,
        meetsDeliveryMinimum: true,
        lines: [
          {
            menuItemId: "mi_01HX",
            name: "Ribeye",
            quantity: 2,
            unitPriceMinor: 1000,
            lineTotalMinor: 2165,
          },
        ],
      },
    },
  },
}

export const storefrontCreateOrderContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/orders",
  summary: "Place a guest order; returns a one-time tracking token.",
  auth: guestAuth,
  body: createGuestOrderBody,
  rateLimit: { limit: GUEST_ORDER_RATE_LIMIT, windowMs: 60_000 },
  successStatus: 201,
  errors: [...guestErrors, "RATE_LIMITED"] as const,
  doc: {
    headers: {
      "Idempotency-Key": "required; replay returns the original order and token",
    },
    body: {
      channel: "dine_in",
      tableId: "tbl_01HX",
      qrToken: "base64url(payload).base64url(hmac)",
      items: [{ menuItemId: "mi_01HX", quantity: 2 }],
      guestName: "A Guest",
      guestPhone: "+8801700000000",
    },
    success: {
      success: true,
      data: {
        order: {
          id: "ord_01HX",
          publicReference: "ORD-4F2A9C",
          status: "submitted",
          channel: "dine_in",
          totalMinor: 2165,
          currency: "USD",
        },
        trackingToken: "24-byte hex token, shown once",
      },
    },
  },
}

export const storefrontGetOrderContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/orders/[reference]",
  summary: "Track a guest order with its tracking token.",
  auth: guestAuth,
  params: referenceParams,
  errors: ["TENANT_NOT_FOUND", "NOT_FOUND"] as const,
  doc: {
    headers: { "x-order-token": "required; the token returned at creation" },
  },
}

export const storefrontServiceRequestContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/orders/[reference]/service-requests",
  summary: "Call the waiter for water, the bill, assistance or cutlery.",
  auth: guestAuth,
  params: referenceParams,
  body: guestServiceRequestBody,
  rateLimit: { limit: 10, windowMs: 60_000 },
  successStatus: 201,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR", "NOT_FOUND", "RATE_LIMITED"] as const,
  doc: {
    headers: { "x-order-token": "required; the token returned at creation" },
    body: { type: "water", note: "Two glasses, please" },
  },
}

export const storefrontProfileContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/profile",
  summary:
    "Read the non-sensitive guest profile summary (recognition + loyalty only).",
  auth: guestAuth,
  query: guestProfileQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
  doc: {
    headers: {
      "x-order-token":
        "optional; a tracking token from a past order marks the caller verified but never unlocks contact details or order history",
    },
    success: {
      success: true,
      data: {
        visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
        known: true,
        displayName: "A Guest",
        visitCount: 2,
        loyalty: { visits: 2, target: 5, remaining: 3 },
        verified: false,
      },
    },
  },
}

export const storefrontAttachContactContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/profile",
  summary:
    "Attach optional contact details to the customer linked to a visitorId; returns only the non-sensitive summary.",
  auth: guestAuth,
  body: guestProfileContactBody,
  rateLimit: { limit: 10, windowMs: 60_000 },
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR", "RATE_LIMITED"] as const,
  doc: {
    body: {
      visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
      name: "A Guest",
      phone: "+8801700000000",
      email: "guest@example.com",
    },
    success: {
      success: true,
      data: {
        visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
        known: true,
        displayName: "A Guest",
        visitCount: 0,
        loyalty: { visits: 0, target: 5, remaining: 5 },
        verified: false,
      },
    },
  },
}

export const storefrontOrderHistoryContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/orders",
  summary:
    "Read the visitor's order history with reorder data (no contact details).",
  auth: guestAuth,
  query: guestOrderHistoryQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: {
        items: [
          {
            reference: "ORD-4F2A9C",
            status: "completed",
            paymentStatus: "paid",
            channel: "dine_in",
            placedAt: "2026-01-01T00:00:00.000Z",
            totalMinor: 2165,
            discountMinor: 0,
            currency: "USD",
            itemCount: 2,
            items: [
              {
                menuItemId: "mi_01HX",
                name: "Ribeye",
                quantity: 2,
                lineTotalMinor: 2165,
                currentPriceMinor: 1000,
                available: true,
              },
            ],
          },
        ],
        nextCursor: null,
        totalOrders: 1,
      },
    },
  },
}

export const storefrontProfileContactContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/profile/contact",
  summary:
    "Read the guest's attached contact details; requires a tracking token from one of their orders.",
  auth: guestAuth,
  query: guestProfileQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
  doc: {
    headers: {
      "x-order-token":
        "required; a tracking token for an order linked to this visitor unlocks the contact fields",
    },
    success: {
      success: true,
      data: {
        visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
        unlocked: true,
        name: "A Guest",
        phone: "+8801700000000",
        email: "guest@example.com",
      },
    },
  },
}

export const contracts = [
  storefrontMenuContract,
  storefrontBranchContract,
  storefrontQuoteContract,
  storefrontCreateOrderContract,
  storefrontOrderHistoryContract,
  storefrontGetOrderContract,
  storefrontServiceRequestContract,
  storefrontProfileContract,
  storefrontProfileContactContract,
  storefrontAttachContactContract,
] as const