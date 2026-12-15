"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"

export type OrgSettings = {
  id: string
  name: string
  slug: string
  timezone: string
  defaultCurrency: "USD" | "BDT"
}

export const settingsKeys = {
  org: ["admin", "settings"] as const,
}

export function useOrgSettings() {
  return useQuery({
    queryKey: settingsKeys.org,
    queryFn: () => apiFetch<OrgSettings>("/api/v1/admin/settings"),
  })
}

export function useUpdateOrgSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      name: string
      timezone: string
      defaultCurrency: "USD" | "BDT"
    }) =>
      apiFetch("/api/v1/admin/settings", { method: "PATCH", json: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: settingsKeys.org })
    },
  })
}
