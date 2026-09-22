/**
 * Service-requests hook — list + status filter, 5s poll.
 */
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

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

export function useServiceRequests(filter: {
  branchId?: string
  status?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.serviceRequests.list(filter.branchId, filter.status ?? "all"),
    queryFn: () =>
      api.get<ServiceRequestList>("/api/service-requests", {
        query: { branchId: filter.branchId, status: filter.status, limit: filter.limit ?? 50 },
      }),
    enabled: !!filter.branchId,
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
      return api.patch<ServiceRequest>(`/api/service-requests/${vars.id}`, {
        status: vars.status,
        resolutionNotes: vars.resolutionNotes,
        assignedToId: vars.assignedToId,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    },
  })
}
