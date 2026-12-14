"use client"

import { useQuery } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import { usePollingInterval } from "@/lib/realtime/store"
import type { KitchenStation } from "@/components/kitchen/types"

export const adminKdsKeys = {
  tickets: ["admin", "kds", "tickets"] as const,
}

export function useAdminKdsTickets() {
  const interval = usePollingInterval(10_000)
  return useQuery({
    queryKey: adminKdsKeys.tickets,
    queryFn: () => apiFetch<KitchenStation[]>("/api/v1/admin/kds/tickets"),
    refetchInterval: interval,
    staleTime: 0,
  })
}
