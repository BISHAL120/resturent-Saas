/**
 * Branches hook — list of branches for the active org.
 * Returns mock active branch so the entire dashboard UI hydrates and functions.
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { mockBranch } from "@/lib/mock-data"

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
    queryFn: async (): Promise<Branch[]> => {
      return [
        {
          id: mockBranch.id,
          organizationId: organizationId ?? "org-demo",
          name: mockBranch.name,
          slug: mockBranch.slug,
          timezone: mockBranch.timezone,
          currency: mockBranch.currency,
          taxRateBps: mockBranch.taxRateBps,
          serviceChargeBps: mockBranch.serviceChargeBps,
          openStatus: "open",
          status: "active",
        },
      ]
    },
    // Wait for the active org before fetching, otherwise every page fires a
    // throwaway query under the "none" key first.
    enabled: Boolean(organizationId),
    staleTime: 5 * 60 * 1000,
  })
}
