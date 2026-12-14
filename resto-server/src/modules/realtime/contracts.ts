/**
 * HTTP ticket contracts. These are ordinary JSON routes; the WebSocket
 * upgrade itself is handled outside Express in ws-server.ts.
 */
import { z } from "zod"

const staffAuth = {
  kind: "roles",
  roles: ["Admin", "Manager", "Waiter", "Kitchen"],
} as const

const guestAuth = { kind: "guest" } as const

export const guestTicketBody = z
  .object({
    reference: z.string().min(1).max(40),
    guestToken: z.string().max(200).optional(),
  })
  .strict()

export const staffTicketContract = {
  method: "POST" as const,
  path: "/api/v1/realtime/ticket",
  summary:
    "Issue a short-lived, single-use WebSocket ticket for a staff member.",
  auth: staffAuth,
  rateLimit: { limit: 60, windowMs: 60_000 },
  errors: [
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "SUBSCRIPTION_INACTIVE",
    "TENANT_NOT_FOUND",
    "REALTIME_DISABLED",
  ] as const,
  doc: {
    success: {
      success: true,
      data: {
        ticket: "eyJ2IjoxLCJraW5kIjoic3RhZmYiLC...",
        expiresAt: "2026-01-01T12:01:00.000Z",
        wsPath: "/api/v1/realtime/ws",
      },
    },
  },
}

export const guestTicketContract = {
  method: "POST" as const,
  path: "/api/v1/realtime/guest-ticket",
  summary:
    "Issue a short-lived, single-use WebSocket ticket scoped to one guest order.",
  auth: guestAuth,
  body: guestTicketBody,
  rateLimit: { limit: 20, windowMs: 60_000 },
  errors: [
    "TENANT_NOT_FOUND",
    "NOT_FOUND",
    "VALIDATION_ERROR",
    "REALTIME_DISABLED",
  ] as const,
  doc: {
    body: {
      reference: "ORD-4F2A9C",
      guestToken: "the tracking token returned at order creation",
    },
    success: {
      success: true,
      data: {
        ticket: "eyJ2IjoxLCJraW5kIjoiZ3Vlc3QiLC...",
        expiresAt: "2026-01-01T12:01:00.000Z",
        wsPath: "/api/v1/realtime/ws",
      },
    },
  },
}

export const contracts = [staffTicketContract, guestTicketContract] as const
