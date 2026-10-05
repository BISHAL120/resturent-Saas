/**
 * KDS query hooks — kitchen display, station-grouped tickets (Mock-powered for UI).
 */
"use client"

import { useQuery } from "@tanstack/react-query"
import { qkeys } from "@/lib/api/client"
import { mockKdsOrders } from "@/lib/mock-data"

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
    queryKey: qkeys.kds.list({ branchId: filter.branchId, station: filter.station }),
    queryFn: async (): Promise<KdsResponse> => {
      let orders = [...mockKdsOrders]
      if (filter.station && filter.station !== "all") {
        orders = orders.filter((o) =>
          o.items.some((i) => i.station.toLowerCase() === filter.station?.toLowerCase()),
        )
      }
      // Copies, not the mutable mock refs — see service-requests.ts for why.
      return {
        orders: orders.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
        fetchedAt: new Date().toISOString(),
      }
    },
    enabled: true,
    refetchInterval: 5_000,
  })
}
