"use client"

import { useQuery } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import type { KitchenStation } from "@/components/kitchen/types"

export const adminKdsKeys = {
  tickets: ["admin", "kds", "tickets"] as const,
}

export function useAdminKdsTickets() {
  return useQuery({
    queryKey: adminKdsKeys.tickets,
    queryFn: () => apiFetch<KitchenStation[]>("/api/v1/admin/kds/tickets"),
    refetchInterval: 10_000,
    staleTime: 0,
  })
}
