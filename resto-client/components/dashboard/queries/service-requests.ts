/**
 * Service-requests hook — list + status filter (Mock-powered for UI).
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockServiceRequests } from "@/lib/mock-data"

export type ServiceRequest = {
  id: string
  branchId: string
  tableSessionId: string | null
  orderId: string | null
  visitorId: string | null
  visitId: string | null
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

const REQUESTS: ServiceRequest[] = mockServiceRequests.map((r, idx) => ({
  id: r.id,
  branchId: "branch-main",
  tableSessionId: `sess_${idx}`,
  orderId: `ord_10${idx + 1}`,
  visitorId: null,
  visitId: null,
  type: r.type === "water_refill" ? "water" : "bill",
  status: r.status === "pending" ? "new" : "acknowledged",
  priority: "normal",
  notes: `Guest requested ${r.type.replace("_", " ")} at ${r.tableLabel}`,
  assignedToId: "emp_1",
  acknowledgedAt: null,
  resolvedAt: null,
  resolutionNotes: null,
  createdAt: r.requestedAt,
  updatedAt: r.requestedAt,
}))

export function useServiceRequests(filter: {
  branchId?: string
  status?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.serviceRequests.list({ branchId: filter.branchId, status: filter.status }),
    queryFn: async (): Promise<ServiceRequestList> => {
      let items = [...REQUESTS]
      if (filter.status && filter.status !== "all") {
        items = items.filter((i) => i.status === filter.status)
      }
      return { items, nextCursor: null }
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
      if (r && vars.status) r.status = vars.status
      return r as ServiceRequest
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    },
  })
}
