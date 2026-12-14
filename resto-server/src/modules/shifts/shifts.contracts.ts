/**
 * Shift contracts: admin scheduling and each staff member's own schedule.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const staffAuth = {
  kind: "roles",
  roles: ["Admin", "Manager", "Waiter", "Kitchen"],
} as const

export const shiftParams = z
  .object({ shiftId: z.string().min(1).max(64) })
  .strict()

export const adminShiftQuery = z
  .object({
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
    employeeId: z.string().min(1).max(64).optional(),
  })
  .strict()

export const staffShiftQuery = z
  .object({
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
  })
  .strict()

export const createShiftBody = z
  .object({
    employeeId: z.string().min(1).max(64),
    startsAt: z.string().trim().min(1).max(64),
    endsAt: z.string().trim().min(1).max(64),
    roleTitle: z.string().trim().max(60).optional(),
    station: z.string().trim().max(60).optional(),
    zone: z.string().trim().max(60).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()

export const updateShiftBody = z
  .object({
    startsAt: z.string().trim().min(1).max(64).optional(),
    endsAt: z.string().trim().min(1).max(64).optional(),
    roleTitle: z.string().trim().max(60).nullable().optional(),
    station: z.string().trim().max(60).nullable().optional(),
    zone: z.string().trim().max(60).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    status: z.enum(["scheduled", "completed", "cancelled"]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

const adminErrors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listAdminShiftsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/shifts",
  summary: "List scheduled shifts for a date range, optionally for one employee.",
  auth: adminAuth,
  query: adminShiftQuery,
  errors: [...adminErrors, "VALIDATION_ERROR"] as const,
  doc: {
    success: {
      success: true,
      data: [
        {
          id: "sh_01HX",
          employeeId: "emp_01HX",
          employeeName: "Ayesha Rahman",
          startsAt: "2026-01-01T17:00:00.000Z",
          endsAt: "2026-01-02T01:00:00.000Z",
          roleTitle: "Waiter",
          station: "Floor",
          zone: "Main",
          notes: null,
          status: "scheduled",
        },
      ],
    },
  },
}

export const createShiftContract = {
  method: "POST" as const,
  path: "/api/v1/admin/shifts",
  summary: "Schedule a shift for an employee.",
  auth: adminAuth,
  body: createShiftBody,
  successStatus: 201,
  errors: [...adminErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    body: {
      employeeId: "emp_01HX",
      startsAt: "2026-01-01T17:00:00.000Z",
      endsAt: "2026-01-02T01:00:00.000Z",
      roleTitle: "Waiter",
      station: "Floor",
    },
  },
}

export const updateShiftContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/shifts/[shiftId]",
  summary: "Reschedule or update a shift.",
  auth: adminAuth,
  params: shiftParams,
  body: updateShiftBody,
  errors: [...adminErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const deleteShiftContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/shifts/[shiftId]",
  summary: "Delete a shift.",
  auth: adminAuth,
  params: shiftParams,
  errors: [...adminErrors, "NOT_FOUND"] as const,
}

export const ownShiftsContract = {
  method: "GET" as const,
  path: "/api/v1/staff/shifts",
  summary: "Read the signed-in staff member's own shifts.",
  auth: staffAuth,
  query: staffShiftQuery,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const,
}

export const contracts = [
  listAdminShiftsContract,
  createShiftContract,
  updateShiftContract,
  deleteShiftContract,
  ownShiftsContract,
] as const
