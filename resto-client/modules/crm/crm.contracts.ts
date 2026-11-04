/**
 * Customer (CRM) contracts. Pure module.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const listCustomersQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

export const customerParams = z
  .object({ customerId: z.string().min(1).max(64) })
  .strict()

export const updateCustomerBody = z
  .object({
    name: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(30).optional(),
    email: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(2000).optional(),
    marketingOptIn: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  })

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const

export const listCustomersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/customers",
  summary: "List or search customers by name, phone or email.",
  auth: adminAuth,
  query: listCustomersQuery,
  errors,
}

export const getCustomerContract = {
  method: "GET" as const,
  path: "/api/v1/admin/customers/[customerId]",
  summary: "Read one customer with history totals.",
  auth: adminAuth,
  params: customerParams,
  errors: [...errors, "NOT_FOUND"] as const,
}

export const updateCustomerContract = {
  method: "PATCH" as const,
  path: "/api/v1/admin/customers/[customerId]",
  summary: "Update customer contact details, notes or consent.",
  auth: adminAuth,
  params: customerParams,
  body: updateCustomerBody,
  errors: [...errors, "VALIDATION_ERROR", "NOT_FOUND"] as const,
}

export const contracts = [
  listCustomersContract,
  getCustomerContract,
  updateCustomerContract,
] as const
