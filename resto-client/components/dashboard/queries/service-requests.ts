/**
 * Service-requests hook — list + status filter (Mock-powered for UI).
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockOrders, mockServiceRequests } from "@/lib/mock-data"

export type ServiceRequest = {
  id: string
  branchId: string
  tableSessionId: string | null
  orderId: string | null
  visitorId: string | null
  visitId: string | null
  /** Denormalized table label so floor views can group without a join. */
  tableLabel: string | null
  type: "water" | "bill" | "cutlery" | "help" | "custom"
  status: "new" | "acknowledged" | "in_progress" | "completed" | "cancelled"
  priority: "low" | "normal" | "high" | "urgent"
  notes: string | null
  assignedToId: string | null
  acknowledgedAt: string | null
  resolvedAt: string | null
  resolutionNotes: string | null
  createdAt: string
  updatedAt: string
}

export type ServiceRequestList = {
  items: ServiceRequest[]
  nextCursor: string | null
}

const REQUEST_TYPE_MAP: Record<string, ServiceRequest["type"]> = {
  water_refill: "water",
  request_bill: "bill",
  cutlery: "cutlery",
  help: "help",
  custom: "custom",
}

const REQUEST_STATUS_MAP: Record<string, ServiceRequest["status"]> = {
  pending: "new",
  assigned: "acknowledged",
  resolved: "completed",
  cancelled: "cancelled",
}

const REQUESTS: ServiceRequest[] = mockServiceRequests.map((r, idx) => ({
  id: r.id,
  branchId: "branch-main",
  tableSessionId: `sess_${idx}`,
  orderId: mockOrders.find((o) => o.tableLabel === r.tableLabel)?.id ?? null,
  visitorId: null,
  visitId: null,
  tableLabel: r.tableLabel,
  type: REQUEST_TYPE_MAP[r.type] ?? "custom",
  status: REQUEST_STATUS_MAP[r.status] ?? "new",
  priority: "normal",
  notes: `Guest requested ${r.type.replace("_", " ")} at ${r.tableLabel}`,
  assignedToId: "emp_1",
  acknowledgedAt: null,
  resolvedAt: null,
  resolutionNotes: null,
  createdAt: r.requestedAt,
  updatedAt: r.requestedAt,
}))

let requestSeq = 0

/** Finish the departing party's open calls before the table is reused. */
export function completeTableRequests(tableLabel: string) {
  const now = new Date().toISOString()
  for (const request of REQUESTS) {
    if (
      request.tableLabel === tableLabel &&
      !["completed", "cancelled"].includes(request.status)
    ) {
      request.status = "completed"
      request.resolvedAt = now
      request.updatedAt = now
    }
  }
}

/**
 * Push a new request into the mock store (guest taps "call waiter").
 * Callers own cache invalidation — see the waiter call simulation.
 */
export function createServiceRequest(input: {
  tableLabel: string
  type: ServiceRequest["type"]
  priority?: ServiceRequest["priority"]
  notes?: string | null
}): ServiceRequest {
  const now = new Date().toISOString()
  const request: ServiceRequest = {
    id: `sr_w${++requestSeq}`,
    branchId: "branch-main",
    tableSessionId: null,
    orderId: null,
    visitorId: null,
    visitId: null,
    tableLabel: input.tableLabel,
    type: input.type,
    status: "new",
    priority: input.priority ?? "normal",
    notes:
      input.notes ?? `Guest requested ${input.type} at ${input.tableLabel}`,
    assignedToId: null,
    acknowledgedAt: null,
    resolvedAt: null,
    resolutionNotes: null,
    createdAt: now,
    updatedAt: now,
  }
  REQUESTS.push(request)
  return request
}

export function useServiceRequests(
  filter: {
    branchId?: string
    status?: string
    limit?: number
  } = {}
) {
  return useQuery({
    queryKey: qkeys.serviceRequests.list({
      branchId: filter.branchId,
      status: filter.status,
    }),
    queryFn: async (): Promise<ServiceRequestList> => {
      let items = [...REQUESTS]
      if (filter.status && filter.status !== "all") {
        items = items.filter((i) => i.status === filter.status)
      }
      // Return copies: the mock mutations change REQUESTS in place, and
      // React Query's structural sharing would otherwise treat refetched
      // data as unchanged and skip notifying observers (e.g. badge counts).
      return { items: items.map((r) => ({ ...r })), nextCursor: null }
    },
    enabled: true,
    refetchInterval: 5_000,
  })
}

export function useUpdateServiceRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      id: string
      status?: ServiceRequest["status"]
      resolutionNotes?: string
      assignedToId?: string
    }) => {
      const r = REQUESTS.find((x) => x.id === vars.id)
      if (!r) throw new Error("Request not found")
      const now = new Date().toISOString()
      if (vars.status) {
        r.status = vars.status
        if (vars.status === "acknowledged" && !r.acknowledgedAt) {
          r.acknowledgedAt = now
        }
        if (vars.status === "completed") r.resolvedAt = now
      }
      if (vars.resolutionNotes !== undefined) {
        r.resolutionNotes = vars.resolutionNotes
      }
      if (vars.assignedToId !== undefined) r.assignedToId = vars.assignedToId
      r.updatedAt = now
      return { ...r }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    },
  })
}
