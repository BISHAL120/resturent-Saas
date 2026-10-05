"use client"

/**
 * Floor data — joins the shared mock tables, orders and service requests
 * into the per-table state the waiter floor renders.
 *
 * Mock-only: seating sessions live in `lib/mock-data/waiter.ts` and are
 * mutated in the client session (see ./ticket.ts). Nothing persists.
 */
import * as React from "react"

import { useQuery } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import { mockTables } from "@/lib/mock-data"
import {
  mockTableSessions,
  type WaiterTableSession,
} from "@/lib/mock-data/waiter"

import {
  useOrdersList,
  type OrderListItem,
} from "@/components/dashboard/queries/orders"
import {
  useServiceRequests,
  type ServiceRequest,
} from "@/components/dashboard/queries/service-requests"

export type TableFloorState = "available" | "reserved" | "seated" | "bill"

export type FloorTable = {
  id: string
  label: string
  capacity: number
  floor: string
  state: TableFloorState
  guests: number | null
  seatedAt: string | null
  orderId: string | null
  orderStatus: string | null
  paymentStatus: string | null
  totalMinor: number
  /** Dishes in the table's order that are ready to run. */
  readyCount: number
  /** Unacknowledged guest requests (status "new"). */
  openRequests: number
}

export type FloorSection = { floor: string; tables: FloorTable[] }

export function useWaiterSessions() {
  return useQuery({
    queryKey: qkeys.waiter.sessions(),
    // Copies, not the mutable mock refs — see service-requests.ts for why.
    queryFn: async (): Promise<WaiterTableSession[]> =>
      mockTableSessions.map((s) => ({ ...s })),
    staleTime: Infinity,
  })
}

function buildTable(
  base: (typeof mockTables)[number],
  sessions: readonly WaiterTableSession[],
  orders: readonly OrderListItem[],
  requests: readonly ServiceRequest[],
): FloorTable {
  const session = sessions.find((s) => s.tableId === base.id) ?? null
  const order = session?.orderId
    ? orders.find((o) => o.id === session.orderId) ?? null
    : null

  const tableRequests = requests.filter((r) => r.tableLabel === base.label)
  const openRequests = tableRequests.filter((r) => r.status === "new").length
  const billRequested = tableRequests.some(
    (r) => r.type === "bill" && r.status === "new",
  )
  const readyCount = (order?.items ?? []).filter(
    (it) => it.status === "ready",
  ).length

  const state: TableFloorState =
    session && billRequested
      ? "bill"
      : session
        ? "seated"
        : base.status === "reserved"
          ? "reserved"
          : "available"

  return {
    id: base.id,
    label: base.label,
    capacity: base.capacity,
    floor: base.floor,
    state,
    guests: session?.guests ?? null,
    seatedAt: session?.seatedAt ?? null,
    orderId: order?.id ?? null,
    orderStatus: order?.status ?? null,
    paymentStatus: order?.paymentStatus ?? null,
    totalMinor: order?.total ?? 0,
    readyCount,
    openRequests,
  }
}

export function useFloorOverview() {
  const sessions = useWaiterSessions()
  const orders = useOrdersList({ limit: 100 })
  const requests = useServiceRequests({ limit: 100 })

  const sections = React.useMemo<FloorSection[]>(() => {
    const orderRows = orders.data?.items ?? []
    const requestRows = requests.data?.items ?? []
    const floors = Array.from(new Set(mockTables.map((t) => t.floor)))
    return floors.map((floor) => ({
      floor,
      tables: mockTables
        .filter((t) => t.floor === floor)
        .map((t) => buildTable(t, sessions.data ?? [], orderRows, requestRows)),
    }))
  }, [sessions.data, orders.data, requests.data])

  return {
    sections,
    isLoading: sessions.isLoading || orders.isLoading || requests.isLoading,
    hasData: !!sessions.data && !!orders.data && !!requests.data,
    error: (sessions.error ?? orders.error ?? requests.error) as Error | null,
  }
}

export function useTableWorkspace(tableId: string) {
  const sessions = useWaiterSessions()
  const orders = useOrdersList({ limit: 100 })
  const requests = useServiceRequests({ limit: 100 })

  const table = React.useMemo(
    () => mockTables.find((t) => t.id === tableId) ?? null,
    [tableId],
  )

  const session = React.useMemo(
    () => (sessions.data ?? []).find((s) => s.tableId === tableId) ?? null,
    [sessions.data, tableId],
  )

  const order = React.useMemo(() => {
    if (!session?.orderId) return null
    return (orders.data?.items ?? []).find((o) => o.id === session.orderId) ?? null
  }, [session, orders.data])

  const tableRequests = React.useMemo(
    () =>
      (requests.data?.items ?? []).filter(
        (r) =>
          table &&
          r.tableLabel === table.label &&
          r.status !== "completed" &&
          r.status !== "cancelled",
      ),
    [requests.data, table],
  )

  return {
    table,
    session,
    order,
    requests: tableRequests,
    isLoading: sessions.isLoading || orders.isLoading || requests.isLoading,
    error: (sessions.error ?? orders.error ?? requests.error) as Error | null,
  }
}
