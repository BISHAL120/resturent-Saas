"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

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
  const params = new URLSearchParams({ limit: "50" })
  if (status !== "all") params.set("status", status)
  return useQuery({
    queryKey: managerRequestKeys.list(status),
    queryFn: () =>
      apiFetch<RequestPage>("/api/v1/manager/service-requests?" + params.toString()),
    refetchInterval: 10_000,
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
