/**
 * Guest service request contracts (staff side). Pure module.
 */
import { z } from "zod"

const waiterAuth = { kind: "roles", roles: ["Waiter"] } as const
const managerAuth = { kind: "roles", roles: ["Manager"] } as const
const adminAuth = { kind: "roles", roles: ["Admin"] } as const

export const requestIdParams = z
  .object({ requestId: z.string().min(1).max(64) })
  .strict()

export const listRequestsQuery = z
  .object({
    status: z.enum(["open", "acknowledged", "resolved"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    cursor: z.string().min(1).optional(),
  })
  .strict()

const requestErrors = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "SUBSCRIPTION_INACTIVE",
  "TENANT_NOT_FOUND",
] as const

export const createServiceRequestBody = z
  .object({
    type: z.enum(["water", "bill", "assistance", "cutlery"]),
    note: z.string().trim().max(200).optional(),
  })
  .strict()

export const waiterListRequestsContract = {
  method: "GET" as const,
  path: "/api/v1/waiter/service-requests",
  summary: "List guest calls, oldest first, optionally filtered by status.",
  auth: waiterAuth,
  query: listRequestsQuery,
  errors: requestErrors,
}

export const waiterAcknowledgeContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/service-requests/[requestId]/acknowledge",
  summary: "Claim a guest call so the floor knows it is handled.",
  auth: waiterAuth,
  params: requestIdParams,
  errors: [...requestErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const waiterResolveContract = {
  method: "POST" as const,
  path: "/api/v1/waiter/service-requests/[requestId]/resolve",
  summary: "Mark a guest call resolved.",
  auth: waiterAuth,
  params: requestIdParams,
  errors: [...requestErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const managerListRequestsContract = {
  method: "GET" as const,
  path: "/api/v1/manager/service-requests",
  summary: "Monitor guest calls across the floor.",
  auth: managerAuth,
  query: listRequestsQuery,
  errors: requestErrors,
}

export const managerAcknowledgeContract = {
  method: "POST" as const,
  path: "/api/v1/manager/service-requests/[requestId]/acknowledge",
  summary: "Acknowledge a guest call as the manager.",
  auth: managerAuth,
  params: requestIdParams,
  errors: [...requestErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const managerResolveContract = {
  method: "POST" as const,
  path: "/api/v1/manager/service-requests/[requestId]/resolve",
  summary: "Resolve a guest call as the manager.",
  auth: managerAuth,
  params: requestIdParams,
  errors: [...requestErrors, "NOT_FOUND", "STATE_CONFLICT"] as const,
}

export const adminListRequestsContract = {
  method: "GET" as const,
  path: "/api/v1/admin/service-requests",
  summary: "Monitor guest calls across the workspace.",
  auth: adminAuth,
  query: listRequestsQuery,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "TENANT_NOT_FOUND"] as const,
}

export const adminAcknowledgeContract = {
  method: "POST" as const,
  path: "/api/v1/admin/service-requests/[requestId]/acknowledge",
  summary: "Acknowledge a guest call as the admin.",
  auth: adminAuth,
  params: requestIdParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "STATE_CONFLICT", "TENANT_NOT_FOUND"] as const,
}

export const adminResolveContract = {
  method: "POST" as const,
  path: "/api/v1/admin/service-requests/[requestId]/resolve",
  summary: "Resolve a guest call as the admin.",
  auth: adminAuth,
  params: requestIdParams,
  errors: ["UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "STATE_CONFLICT", "TENANT_NOT_FOUND"] as const,
}

export const contracts = [
  waiterListRequestsContract,
  waiterAcknowledgeContract,
  waiterResolveContract,
  managerListRequestsContract,
  managerAcknowledgeContract,
  managerResolveContract,
  adminListRequestsContract,
  adminAcknowledgeContract,
  adminResolveContract,
] as const