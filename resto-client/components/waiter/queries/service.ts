"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

export type WaiterServiceRequest = {
  id: string
  type: string
  status: string
  note: string | null
  tableLabel: string | null
  createdAt: string
  ageSeconds: number
}

type RequestPage = {
  items: WaiterServiceRequest[]
  nextCursor: string | null
}

export const waiterRequestKeys = {
  list: (status: string) => ["waiter", "service-requests", status] as const,
}

export function useWaiterRequests(status: string) {
  const interval = usePollingInterval(10_000)
  const params = new URLSearchParams({ limit: "50" })
  if (status !== "all") params.set("status", status)
  return useQuery({
    queryKey: waiterRequestKeys.list(status),
    queryFn: () =>
      apiFetch<RequestPage>("/api/v1/waiter/service-requests?" + params.toString()),
    refetchInterval: interval,
    staleTime: 0,
  })
}

function useInvalidateRequests() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["waiter", "service-requests"] })
  }
}

export function useAcknowledgeWaiterRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch(
        "/api/v1/waiter/service-requests/" + requestId + "/acknowledge",
        { method: "POST" },
      ),
    onSuccess: invalidate,
  })
}

export function useResolveWaiterRequest() {
  const invalidate = useInvalidateRequests()
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch("/api/v1/waiter/service-requests/" + requestId + "/resolve", {
        method: "POST",
      }),
    onSuccess: invalidate,
  })
}
