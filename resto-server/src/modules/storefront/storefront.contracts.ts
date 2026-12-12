/**
 * Storefront (guest) contracts. Guest auth = tenant host, no session.
 */
import { z } from "zod"

const guestAuth = { kind: "guest" } as const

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

export const quoteBody = z
  .object({
    tableId: z.string().min(1).max(64).optional(),
    offerCode: z.string().trim().min(1).max(24).optional(),
    items: guestItems,
  })
  .strict()

export const createGuestOrderBody = z
  .object({
    tableId: z.string().min(1).max(64).optional(),
    offerCode: z.string().trim().min(1).max(24).optional(),
    items: guestItems,
    guestName: z.string().trim().max(100).optional(),
    guestPhone: z.string().trim().max(30).optional(),
    note: z.string().trim().max(500).optional(),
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

export const storefrontQuoteContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/quote",
  summary: "Price a cart without creating an order.",
  auth: guestAuth,
  body: quoteBody,
  rateLimit: { limit: 30, windowMs: 60_000 },
  errors: guestErrors,
  doc: {
    body: { tableId: "tbl_01HX", items: [{ menuItemId: "mi_01HX", quantity: 2 }] },
    success: {
      success: true,
      data: {
        branchId: "br_01HX",
        currency: "USD",
        subtotalMinor: 2000,
        taxMinor: 165,
        serviceChargeMinor: 0,
        totalMinor: 2165,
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
  rateLimit: { limit: 10, windowMs: 60_000 },
  successStatus: 201,
  errors: [...guestErrors, "RATE_LIMITED"] as const,
  doc: {
    headers: {
      "Idempotency-Key": "required; replay returns the original order and token",
    },
    body: {
      tableId: "tbl_01HX",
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

export const contracts = [
  storefrontMenuContract,
  storefrontQuoteContract,
  storefrontCreateOrderContract,
  storefrontGetOrderContract,
  storefrontServiceRequestContract,
] as const