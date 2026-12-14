/**
 * Admin CSV export contracts. Responses are `text/csv`, not the JSON envelope.
 */
import { z } from "zod"

const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const exportRangeQuery = z
  .object({
    from: z.string().trim().min(1).optional(),
    to: z.string().trim().min(1).optional(),
  })
  .strict()

const errors = ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND", "VALIDATION_ERROR"] as const

export const exportOrdersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/exports/orders",
  summary: "Download orders as CSV for a date range (all matching records, up to 5000).",
  auth: adminAuth,
  query: exportRangeQuery,
  errors,
  doc: {
    headers: { Accept: "text/csv" },
    success: "reference,placed_at,status,channel,table,guest_name,...\r\nORD-4F2A9C,2026-01-01T12:00:00.000Z,completed,takeaway,,A Guest,...\r\n",
  },
}

export const exportSalesContract = {
  method: "GET" as const,
  path: "/api/v1/admin/exports/sales",
  summary: "Download daily sales as CSV for a date range.",
  auth: adminAuth,
  query: exportRangeQuery,
  errors,
  doc: {
    success: "date,orders,gross_minor\r\n2026-01-01,12,24500\r\n",
  },
}

export const exportCustomersContract = {
  method: "GET" as const,
  path: "/api/v1/admin/exports/customers",
  summary: "Download the customer list as CSV (up to 5000 records).",
  auth: adminAuth,
  errors,
  doc: {
    success: "customer_id,name,phone,email,visits,total_spent_minor,...\r\ncus_01HX,Ayesha,+8801700000001,ayesha@example.com,6,48200,...\r\n",
  },
}

export const contracts = [
  exportOrdersContract,
  exportSalesContract,
  exportCustomersContract,
] as const
