"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type AdminServiceRequest = {
  id: string
  type: string
  status: string
  note: string | null
  tableId: string | null
  tableLabel: string | null
  orderId: string | null
  createdAt: string
  acknowledgedAt: string | null
  resolvedAt: string | null
  ageSeconds: number
}

export type ServiceRequestPage = {
  items: AdminServiceRequest[]
  nextCursor: string | null
}

export const serviceRequestKeys = {
  list: (status: string) => ["admin", "service-requests", status] as const,
}

export function useAdminServiceRequests(status: string) {
  const interval = usePollingInterval(10_000)
  const params = new URLSearchParams({ limit: "50" })
  if (status !== "all") params.set("status", status)
  return useQuery({
    queryKey: serviceRequestKeys.list(status),
    queryFn: () =>
      apiFetch<ServiceRequestPage>(
        "/api/v1/admin/service-requests?" + params.toString(),
      ),
    refetchInterval: interval,
    staleTime: 0,
  })
}

function useInvalidateRequests() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "service-requests"] })
  }
}

export function useAcknowledgeRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch(
        "/api/v1/admin/service-requests/" + requestId + "/acknowledge",
        { method: "POST" },
      ),
    onSuccess: invalidate,
  })
}

export function useResolveRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch("/api/v1/admin/service-requests/" + requestId + "/resolve", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}
