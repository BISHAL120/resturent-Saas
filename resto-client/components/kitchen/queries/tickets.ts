"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"

import type { KitchenStation } from "../types"

export const kitchenKeys = {
  tickets: ["kitchen", "tickets"] as const,
}

export function useKitchenTickets() {
  const interval = usePollingInterval(5_000)
  return useQuery({
    queryKey: kitchenKeys.tickets,
    queryFn: () => apiFetch<KitchenStation[]>("/api/v1/kitchen/tickets"),
    refetchInterval: interval,
    staleTime: 0,
    retry: 1,
  })
}

export function useKitchenItemAction(action: "start" | "ready") {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (itemId: string) =>
      apiFetch("/api/v1/kitchen/items/" + itemId + "/" + action, {
        method: "POST",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: kitchenKeys.tickets })
    },
  })
}
