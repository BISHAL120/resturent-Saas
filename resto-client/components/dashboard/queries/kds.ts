/**
 * KDS query hooks — kitchen display, station-grouped tickets.
 *
 * Defaults to a 5s poll (matches Overview; can be overridden per page
 * for less critical screens).
 */
"use client"

import { useQuery } from "@tanstack/react-query"

import { api, qkeys } from "@/lib/api/client"

export type KdsOrder = {
  orderId: string
  publicReference: string
  status: string
  tableLabel: string | null
  placedAt: string
  items: Array<{
    id: string
    name: string
    quantity: number
    notes: string | null
    station: string
    status: string
    modifiers: Array<{ name: string; priceDelta: number }>
  }>
}

export type KdsResponse = { orders: KdsOrder[]; fetchedAt: string }

export function useKdsQueue(filter: {
  branchId?: string
  station?: string
  limit?: number
} = {}) {
  return useQuery({
    queryKey: qkeys.kds.list(filter.branchId, filter.station ?? "all"),
    queryFn: () =>
      api.get<KdsResponse>("/api/kds", {
        query: { branchId: filter.branchId, station: filter.station, limit: filter.limit ?? 50 },
      }),
    enabled: !!filter.branchId,
    refetchInterval: 5_000,
  })
}
