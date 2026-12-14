/**
 * Reservation contracts: guest booking requests and staff seating.
 * Pure module (zod only).
 */
import { z } from "zod"

const guestAuth = { kind: "guest" } as const
const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const reservationIdParams = z
  .object({ reservationId: z.string().min(1).max(64) })
  .strict()

export const guestCreateReservationBody = z
  .object({
    visitorId: z.uuid(),
    guestName: z.string().trim().min(1).max(100),
    guestPhone: z.string().trim().min(5).max(30),
    guestEmail: z.email().max(254).optional(),
    partySize: z.number().int().min(1).max(20),
    reservationAt: z.string().trim().min(1).max(64),
    note: z.string().trim().max(500).optional(),
  })
  .strict()

export const guestReservationQuery = z
  .object({
    visitorId: z.uuid(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict()

export const guestCancelReservationBody = z
  .object({ visitorId: z.uuid() })
  .strict()

export const adminReservationQuery = z
  .object({
    status: z
      .enum(["pending", "confirmed", "seated", "completed", "cancelled", "no_show"])
      .optional(),
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  })
  .strict()

export const adminCancelReservationBody = z
  .object({ reason: z.string().trim().min(3).max(500) })
  .strict()

const guestErrors = ["TENANT_NOT_FOUND", "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT", "RATE_LIMITED"] as const
const adminErrors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const guestCreateReservationContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/reservations",
  summary:
    "Request a table reservation; the server assigns a fitting table or rejects the slot.",
  auth: guestAuth,
  body: guestCreateReservationBody,
  rateLimit: { limit: 10, windowMs: 60_000 },
  successStatus: 201,
  errors: guestErrors,
  doc: {
    body: {
      visitorId: "6f9b2c1e-6f6a-4f2e-9c1a-3a8c5d7e9b10",
      guestName: "Ayesha Rahman",
      guestPhone: "+8801700000001",
      partySize: 2,
      reservationAt: "2026-12-20T19:30:00.000Z",
      note: "Window seat if possible",
    },
    success: {
      success: true,
      data: {
        id: "res_01HX",
        tableId: "tbl_01HX",
        tableLabel: "T4",
        partySize: 2,
        reservationAt: "2026-12-20T19:30:00.000Z",
        durationMinutes: 90,
        status: "pending",
      },
    },
  },
}

export const guestListReservationsContract = {
  method: "GET" as const,
  path: "/api/v1/storefront/reservations",
  summary: "List the visitor's own reservations.",
  auth: guestAuth,
  query: guestReservationQuery,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
}

export const guestCancelReservationContract = {
  method: "POST" as const,
  path: "/api/v1/storefront/reservations/[reservationId]/cancel",
  summary: "Cancel the visitor's own reservation.",
  auth: guestAuth,
  params: reservationIdParams,
  body: guestCancelReservationBody,
  errors: ["TENANT_NOT_FOUND", "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const adminListReservationsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/reservations",
  summary: "List reservations with optional status and date range filters.",
  auth: adminAuth,
  query: adminReservationQuery,
  errors: [...adminErrors, "VALIDATION_ERROR"] as const,
}

export const adminConfirmReservationContract = {
  method: "POST" as const,
  path: "/api/v1/admin/reservations/[reservationId]/confirm",
  summary: "Confirm a pending reservation and hold its table.",
  auth: adminAuth,
  params: reservationIdParams,
  errors: [...adminErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const adminSeatReservationContract = {
  method: "POST" as const,
  path: "/api/v1/admin/reservations/[reservationId]/seat",
  summary: "Seat a reservation, opening the table session.",
  auth: adminAuth,
  params: reservationIdParams,
  errors: [...adminErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const adminCancelReservationContract = {
  method: "POST" as const,
  path: "/api/v1/admin/reservations/[reservationId]/cancel",
  summary: "Cancel a reservation with a reason, releasing its table.",
  auth: adminAuth,
  params: reservationIdParams,
  body: adminCancelReservationBody,
  errors: [...adminErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const contracts = [
  guestCreateReservationContract,
  guestListReservationsContract,
  guestCancelReservationContract,
  adminListReservationsContract,
  adminConfirmReservationContract,
  adminSeatReservationContract,
  adminCancelReservationContract,
] as const
