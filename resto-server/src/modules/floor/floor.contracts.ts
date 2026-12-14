/**
 * Floor contracts: branches, tables and seating sessions.
 * Pure module (zod only).
 */
import { z } from "zod"

import { httpUrl, openingHoursSchema, socialLinksSchema } from "./branch-profile"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const
const waiterAuth = { kind: "roles", roles: ["Waiter"] } as const
const profileAuth = { kind: "roles", roles: ["Admin", "Manager"] } as const

const name = z.string().trim().min(1).max(100)

export const branchParams = z
  .object({ branchId: z.string().min(1).max(64) })
  .strict()

export const updateBranchBody = z
  .object({
    name: name.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    address: z.string().trim().max(500).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    email: z.email().max(254).nullable().optional(),
    logoUrl: httpUrl.nullable().optional(),
    bannerUrl: httpUrl.nullable().optional(),
    openingHours: openingHoursSchema.optional(),
    socialLinks: socialLinksSchema.optional(),
    timezone: z.string().trim().min(1).max(100).optional(),
    taxRateBps: z.number().int().min(0).max(10_000).optional(),
    serviceChargeBps: z.number().int().min(0).max(10_000).optional(),
    acceptingOrders: z.boolean().optional(),
    etaOverrideMinutes: z.number().int().min(0).max(240).nullable().optional(),
    deliveryEnabled: z.boolean().optional(),
    deliveryFeeMinor: z.number().int().min(0).max(100_000).optional(),
    deliveryFreeAboveMinor: z
      .number()
      .int()
      .min(0)
      .max(10_000_000)
      .nullable()
      .optional(),
    deliveryMinOrderMinor: z.number().int().min(0).max(1_000_000).optional(),
    deliveryEtaMinutes: z.number().int().min(0).max(240).nullable().optional(),
    notice: z.string().trim().max(500).nullable().optional(),
    noticeUntil: z.string().trim().min(1).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const createTableBody = z
  .object({
    label: z.string().trim().min(1).max(40),
    branchId: z.string().min(1).optional(),
    zone: z.string().trim().min(1).max(60).optional(),
    seats: z.number().int().min(1).max(30),
    position: z.number().int().min(0).max(999).optional(),
  })
  .strict()

export const updateTableBody = z
  .object({
    label: z.string().trim().min(1).max(40).optional(),
    zone: z.string().trim().min(1).max(60).optional(),
    seats: z.number().int().min(1).max(30).optional(),
    position: z.number().int().min(0).max(999).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const tableParams = z
  .object({ tableId: z.string().min(1).max(64) })
  .strict()

export const seatBody = z
  .object({ guestCount: z.number().int().min(1).max(50) })
  .strict()

export const transferBody = z
  .object({ toTableId: z.string().min(1).max(64) })
  .strict()

const branchErrors = ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const
const floorErrors = ["UNAUTHENTICATED", "FORBIDDEN", "SUBSCRIPTION_INACTIVE", "TENANT_NOT_FOUND"] as const

export const listBranchesContract = {
  method: "GET" as const,
  path: "/api/v1/admin/branches",
  summary: "List the workspace's branches.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const updateBranchContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/branches/[branchId]",
  summary:
    "Update a branch profile (contact, hours, links), tax/service rates and service notice.",
  auth: profileAuth,
  params: branchParams,
  body: updateBranchBody,
  errors: branchErrors,
  doc: {
    body: {
      name: "Acme Bistro - Main",
      description: "Seasonal neighbourhood bistro.",
      address: "12 Main Street, Springfield",
      phone: "+15550100",
      email: "hello@acme.test",
      openingHours: { mon: { open: "09:00", close: "22:00" } },
      socialLinks: { instagram: "https://instagram.com/acme" },
      taxRateBps: 825,
      serviceChargeBps: 1000,
      acceptingOrders: true,
      notice: "Kitchen closes at 22:30",
    },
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
        openingHours: { mon: { open: "09:00", close: "22:00" } },
        socialLinks: { instagram: "https://instagram.com/acme" },
        timezone: "America/Los_Angeles",
        currency: "USD",
        taxRateBps: 825,
        serviceChargeBps: 1000,
        acceptingOrders: true,
        etaOverrideMinutes: null,
        notice: "Kitchen closes at 22:30",
        noticeUntil: null,
      },
    },
  },
}

export const listTablesContract = {
  method: "GET" as const,
  path: "/api/v1/admin/tables",
  summary: "List tables with their open session, if any.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const createTableContract = {
  method: "POST" as const,
  path: "/api/v1/admin/tables",
  summary: "Create a table on the floor plan.",
  auth: adminAuth,
  body: createTableBody,
  successStatus: 201,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "DUPLICATE", "TENANT_NOT_FOUND"] as const,
}

export const updateTableContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/tables/[tableId]",
  summary: "Rename, resize or move a table on the floor plan.",
  auth: adminAuth,
  params: tableParams,
  body: updateTableBody,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "DUPLICATE", "TENANT_NOT_FOUND"] as const,
}

export const deleteTableContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/tables/[tableId]",
  summary: "Delete a table; tables with an open session are rejected.",
  auth: adminAuth,
  params: tableParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "STATE_CONFLICT", "TENANT_NOT_FOUND"] as const,
}

export const managerFloorContract = {
  method: "GET" as const,
  path: "/api/v1/manager/floor",
  summary: "Read the floor: tables, status and open sessions.",
  auth: managerAuth,
  errors: floorErrors,
}

export const managerClearTableContract = {
  method: "POST" as const,
  path: "/api/v1/manager/floor/tables/[tableId]/clear",
  summary: "Close a table session and free the table.",
  auth: managerAuth,
  params: tableParams,
  errors: [...floorErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const managerTransferTableContract = {
  method: "POST" as const,
  path: "/api/v1/manager/floor/tables/[tableId]/transfer",
  summary: "Move an open session to another free table.",
  auth: managerAuth,
  params: tableParams,
  body: transferBody,
  errors: [...floorErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const waiterFloorContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/floor",
  summary: "Read the floor for table service.",
  auth: waiterAuth,
  errors: floorErrors,
}

export const waiterTableContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/tables/[tableId]",
  summary: "Read one table and its open session.",
  auth: waiterAuth,
  params: tableParams,
  errors: [...floorErrors, "NOT_FOUND"] as const,
}

export const waiterSeatContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/tables/[tableId]/seat",
  summary: "Seat guests at a free table (one open session per table).",
  auth: waiterAuth,
  params: tableParams,
  body: seatBody,
  successStatus: 201,
  errors: [...floorErrors, "VALIDATION_ERROR", "NOT_FOUND", "STATE_CONFLICT"] as const,
  doc: {
    body: { guestCount: 2 },
    success: {
      success: true,
      data: {
        id: "tbl_01HX",
        label: "Table 4",
        zone: "Main",
        seats: 4,
        status: "occupied",
        position: 3,
        session: {
          id: "ts_01HX",
          guestCount: 2,
          openedAt: "2026-01-01T12:00:00.000Z",
          openedById: "usr_01HX",
        },
      },
    },
  },
}

export const waiterClearContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/tables/[tableId]/clear",
  summary: "Close the table session and mark the table free.",
  auth: waiterAuth,
  params: tableParams,
  errors: [...floorErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const updateOperationsBody = z
  .object({
    acceptingOrders: z.boolean().optional(),
    etaOverrideMinutes: z.number().int().min(0).max(240).nullable().optional(),
    notice: z.string().trim().max(500).nullable().optional(),
    noticeUntil: z.string().trim().min(1).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const managerOperationsContract = {
  method: "GET" as const,
  path: "/api/v1/manager/operations",
  summary: "Read service controls: accepting orders, ETA override and notice.",
  auth: managerAuth,
  errors: floorErrors,
}

export const managerUpdateOperationsContract = {
  method: "PATCH" as const,
  path: "/api/v1/manager/operations",
  summary: "Update service controls during service.",
  auth: managerAuth,
  body: updateOperationsBody,
  errors: [...floorErrors, "VALIDATION_ERROR"] as const,
}

export const contracts = [
  listBranchesContract,
  updateBranchContract,
  listTablesContract,
  createTableContract,
  updateTableContract,
  deleteTableContract,
  managerFloorContract,
  managerClearTableContract,
  managerTransferTableContract,
  waiterFloorContract,
  waiterTableContract,
  waiterSeatContract,
  waiterClearContract,
  managerOperationsContract,
  managerUpdateOperationsContract,
] as const