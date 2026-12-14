/**
 * Catalog contracts: workspace menu categories, items and availability.
 * Pure module (zod only) so the doc generator can import it.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const
const waiterAuth = { kind: "roles", roles: ["Waiter"] } as const

const name = z.string().trim().min(1).max(100)
const position = z.number().int().min(0).max(9999)
const priceMinor = z.number().int().min(0).max(10_000_000)

export const createCategoryBody = z
  .object({ name, position: position.optional() })
  .strict()

export const updateCategoryBody = z
  .object({
    name: name.optional(),
    position: position.optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const createItemBody = z
  .object({
    categoryId: z.string().min(1, "Category is required."),
    name,
    description: z.string().trim().max(500).optional(),
    priceMinor,
    station: z.string().trim().min(1).max(40).optional(),
    available: z.boolean().optional(),
    featured: z.boolean().optional(),
    position: position.optional(),
  })
  .strict()

export const updateItemBody = z
  .object({
    categoryId: z.string().min(1).optional(),
    name: name.optional(),
    description: z.string().trim().max(500).optional(),
    priceMinor: priceMinor.optional(),
    station: z.string().trim().min(1).max(40).optional(),
    available: z.boolean().optional(),
    featured: z.boolean().optional(),
    position: position.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

export const availabilityBody = z
  .object({
    available: z.boolean(),
    soldOutUntil: z.string().trim().min(1).nullable().optional(),
  })
  .strict()

export const categoryParams = z
  .object({ categoryId: z.string().min(1).max(64) })
  .strict()
export const itemParams = z.object({ itemId: z.string().min(1).max(64) }).strict()

export const adminMenuContract = {
  method: "GET" as const,
  path: "/api/v1/admin/menu",
  summary: "Read the full menu: categories with items, including unavailable ones.",
  auth: adminAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const createCategoryContract = {
  method: "POST" as const,
  path: "/api/v1/admin/menu/categories",
  summary: "Create a menu category (slug is derived from the name).",
  auth: adminAuth,
  body: createCategoryBody,
  successStatus: 201,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "DUPLICATE", "TENANT_NOT_FOUND"] as const,
}

export const updateCategoryContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/menu/categories/[categoryId]",
  summary: "Rename, reorder or (de)activate a category.",
  auth: adminAuth,
  params: categoryParams,
  body: updateCategoryBody,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const deleteCategoryContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/menu/categories/[categoryId]",
  summary: "Delete an empty category; categories with items are rejected.",
  auth: adminAuth,
  params: categoryParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "STATE_CONFLICT", "TENANT_NOT_FOUND"] as const,
}

export const createItemContract = {
  method: "POST" as const,
  path: "/api/v1/admin/menu/items",
  summary: "Create a menu item in one of the workspace's categories.",
  auth: adminAuth,
  body: createItemBody,
  successStatus: 201,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const updateItemContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/menu/items/[itemId]",
  summary: "Update a menu item's details, price, station or category.",
  auth: adminAuth,
  params: itemParams,
  body: updateItemBody,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const deleteItemContract = {
  method: "DELETE" as const,
  path: "/api/v1/admin/menu/items/[itemId]",
  summary: "Delete a menu item.",
  auth: adminAuth,
  params: itemParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const adminAvailabilityContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/menu/items/[itemId]/availability",
  summary: "Mark an item available or sold out (optionally until a time).",
  auth: adminAuth,
  params: itemParams,
  body: availabilityBody,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const managerAvailabilityListContract = {
  method: "GET" as const,
  path: "/api/v1/manager/menu/availability",
  summary: "List the menu with availability for floor/kitchen oversight.",
  auth: managerAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "SUBSCRIPTION_INACTIVE", "TENANT_NOT_FOUND"] as const,
}

export const managerAvailabilityContract = {
  method: "PATCH" as const,
  path: "/api/v1/manager/menu/items/[itemId]/availability",
  summary: "Toggle an item's availability during service.",
  auth: managerAuth,
  params: itemParams,
  body: availabilityBody,
  errors: ["VALIDATION_ERROR", "UNAUTHENTICATED", "FORBIDDEN", "SUBSCRIPTION_INACTIVE", "NOT_FOUND", "TENANT_NOT_FOUND"] as const,
}

export const waiterMenuContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/menu",
  summary: "Read the menu available to staff for taking orders.",
  auth: waiterAuth,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "SUBSCRIPTION_INACTIVE", "TENANT_NOT_FOUND"] as const,
}

export const contracts = [
  adminMenuContract,
  createCategoryContract,
  updateCategoryContract,
  deleteCategoryContract,
  createItemContract,
  updateItemContract,
  deleteItemContract,
  adminAvailabilityContract,
  managerAvailabilityListContract,
  managerAvailabilityContract,
  waiterMenuContract,
] as const
