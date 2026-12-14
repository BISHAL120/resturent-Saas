"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type ManagerServiceRequest = {
  id: string
  type: string
  status: string
  note: string | null
  tableLabel: string | null
  createdAt: string
  ageSeconds: number
}

type RequestPage = {
  items: ManagerServiceRequest[]
  nextCursor: string | null
}

export const managerRequestKeys = {
  list: (status: string) => ["manager", "service-requests", status] as const,
}

export function useManagerRequests(status: string) {
  const interval = usePollingInterval(10_000)
  const params = new URLSearchParams({ limit: "50" })
  if (status !== "all") params.set("status", status)
  return useQuery({
    queryKey: managerRequestKeys.list(status),
    queryFn: () =>
      apiFetch<RequestPage>("/api/v1/manager/service-requests?" + params.toString()),
    refetchInterval: interval,
    staleTime: 0,
  })
}

function useInvalidateRequests() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["manager", "service-requests"] })
  }
}

export function useAcknowledgeManagerRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch(
        "/api/v1/manager/service-requests/" + requestId + "/acknowledge",
        { method: "POST" },
      ),
    onSuccess: invalidate,
  })
}

export function useResolveManagerRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch("/api/v1/manager/service-requests/" + requestId + "/resolve", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}
