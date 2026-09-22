/**
 * Branches hook — list of branches for the active org. Used by pages
 * that need a branchId (KPIs, finance, KDS, etc.).
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api } from "@/lib/api/client"

export type Branch = {
  id: string
  organizationId: string
  name: string
  slug: string
  timezone: string
  currency: string
  taxRateBps: number
  serviceChargeBps: number
  openStatus: "open" | "closing_soon" | "closed"
  status: "active" | "inactive"
}

export function useBranches(organizationId?: string) {
  return useQuery({
    queryKey: ["branches", "list", organizationId ?? "none"] as const,
    queryFn: () =>
      api.get<Branch[]>("/api/branches", {
        query: { organizationId },
      }),
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000,
  })
}
