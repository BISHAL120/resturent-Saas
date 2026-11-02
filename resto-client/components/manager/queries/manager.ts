"use client"

/**
 * Manager query/mutation layer.
 *
 * Composes the shared staff queries (orders, requests, KDS, menu, finance,
 * floor) with manager-only derivations (attention queue, metrics, station
 * load, payment overview) and the in-session manager stores (activity log,
 * floor overrides, service controls). Mock-only, like every staff surface.
 */
import * as React from "react"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { qkeys } from "@/lib/api/client"
import { mockCategories, mockEmployees } from "@/lib/mock-data"
import {
  buildAttentionQueue,
  computeManagerMetrics,
  type AttentionItem,
  type ManagerMetrics,
} from "@/lib/manager/attention"
import { listManagerEvents, recordManagerEvent } from "@/lib/manager/events"
import {
  getOrderEta,
  orderEtaVersion,
  setOrderEta,
  subscribeOrderEta,
} from "@/lib/manager/eta"
import {
  blockTable,
  completeCleaning,
  floorOpsVersion,
  getTableAssignee,
  getTableOverride,
  reassignTable,
  requestCleaning,
  subscribeFloorOps,
  unblockTable,
} from "@/lib/manager/floor-ops"
import { stationLoad } from "@/lib/manager/kitchen"
import {
  addNotice,
  getOperationsState,
  removeNotice,
  setChannelOpen,
  setEtaOverride,
  type OperationsChannel,
} from "@/lib/manager/operations"
import { outstandingOrders, paymentOverview } from "@/lib/manager/payments"
import { useNow } from "@/lib/manager/use-now"

import { useKdsQueue } from "@/components/dashboard/queries/kds"
import { useToggleAvailability } from "@/components/dashboard/queries/menu"
import {
  useOrdersList,
  useTransitionOrder,
} from "@/components/dashboard/queries/orders"
import {
  useServiceRequests,
  useUpdateServiceRequest,
} from "@/components/dashboard/queries/service-requests"
import { useSalesSummary } from "@/components/dashboard/queries/finance"
import {
  useFloorOverview,
  useTableWorkspace,
} from "@/components/waiter/queries/floor"

// ────────────────────────────────────────────────────────────────────────
// Activity log
// ────────────────────────────────────────────────────────────────────────

export function useManagerEvents(filter?: {
  entityType?: string
  entityId?: string
  limit?: number
}) {
  return useQuery({
    queryKey: qkeys.manager.events(filter),
    queryFn: async () => {
      let events = listManagerEvents()
      if (filter?.entityType) {
        events = events.filter(
          (event) => event.entityType === filter.entityType
        )
      }
      if (filter?.entityId) {
        events = events.filter((event) => event.entityId === filter.entityId)
      }
      if (filter?.limit) events = events.slice(0, filter.limit)
      return events
    },
    refetchInterval: 10_000,
  })
}

// ────────────────────────────────────────────────────────────────────────
// Service controls
// ────────────────────────────────────────────────────────────────────────

export function useManagerOperations() {
  return useQuery({
    queryKey: qkeys.manager.operations(),
    queryFn: async () => getOperationsState(),
    refetchInterval: 15_000,
  })
}

function useOperationsInvalidation() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: qkeys.manager.operations() })
    void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
  }
}

export function useSetChannelControl() {
  const invalidate = useOperationsInvalidation()
  return useMutation({
    mutationFn: async (vars: {
      channel: OperationsChannel
      open: boolean
      reason: string
    }) => setChannelOpen(vars.channel, vars.open, vars.reason),
    onSuccess: invalidate,
  })
}

export function useSetEtaOverride() {
  const invalidate = useOperationsInvalidation()
  return useMutation({
    mutationFn: async (vars: { minutes: number | null; reason: string }) =>
      setEtaOverride(vars.minutes, vars.reason),
    onSuccess: invalidate,
  })
}

export function useAddNotice() {
  const invalidate = useOperationsInvalidation()
  return useMutation({
    mutationFn: async (vars: { text: string; expiresAt: string | null }) =>
      addNotice(vars.text, vars.expiresAt),
    onSuccess: invalidate,
  })
}

export function useRemoveNotice() {
  const invalidate = useOperationsInvalidation()
  return useMutation({
    mutationFn: async (id: string) => removeNotice(id),
    onSuccess: invalidate,
  })
}

// ────────────────────────────────────────────────────────────────────────
// Menu availability (delegated override with reason)
// ────────────────────────────────────────────────────────────────────────

export function useManagerToggleAvailability() {
  const qc = useQueryClient()
  const toggle = useToggleAvailability()
  return useMutation({
    mutationFn: async (vars: {
      itemId: string
      name: string
      isSoldOut: boolean
      reason?: string | null
      expiryHours?: number | null
    }) => {
      await toggle.mutateAsync({
        itemId: vars.itemId,
        isSoldOut: vars.isSoldOut,
      })
      recordManagerEvent({
        action: vars.isSoldOut ? "menu.sold_out" : "menu.available",
        entityType: "menu_item",
        entityId: vars.itemId,
        reference: vars.name,
        reason: vars.reason ?? null,
        detail:
          vars.isSoldOut && vars.expiryHours
            ? `Auto-restore in ${vars.expiryHours}h`
            : null,
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
    },
  })
}

// ────────────────────────────────────────────────────────────────────────
// Orders
// ────────────────────────────────────────────────────────────────────────

export function useOrderEta(orderId: string | null) {
  const version = React.useSyncExternalStore(
    subscribeOrderEta,
    orderEtaVersion,
    () => 0
  )
  // Body reads `version` so the override snapshot refreshes on every change.
  const snapshot = React.useMemo(
    () => ({ version, eta: orderId ? getOrderEta(orderId) : null }),
    [orderId, version]
  )
  return snapshot.eta
}

export function useSetOrderEta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      reference: string
      minutes: number
      reason: string
    }) => setOrderEta(vars),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
    },
  })
}

export function useManagerOrderActions() {
  const qc = useQueryClient()
  const transition = useTransitionOrder()
  return useMutation({
    mutationFn: async (vars: {
      orderId: string
      reference: string
      toStatus: string
      reason?: string | null
    }) => {
      await transition.mutateAsync({
        orderId: vars.orderId,
        toStatus: vars.toStatus,
        reason: vars.reason ?? undefined,
      })
      recordManagerEvent({
        action: `order.${vars.toStatus}`,
        entityType: "order",
        entityId: vars.orderId,
        reference: vars.reference,
        reason: vars.reason ?? null,
        detail: null,
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
    },
  })
}

// ────────────────────────────────────────────────────────────────────────
// Guest service requests
// ────────────────────────────────────────────────────────────────────────

export function useManagerRequestActions() {
  const qc = useQueryClient()
  const update = useUpdateServiceRequest()
  return useMutation({
    mutationFn: async (vars: {
      id: string
      tableLabel: string | null
      type: string
      status?: "acknowledged" | "completed" | "in_progress"
      assignedToId?: string
      assigneeName?: string
      resolutionNotes?: string
    }) => {
      await update.mutateAsync({
        id: vars.id,
        status: vars.status,
        assignedToId: vars.assignedToId,
        resolutionNotes: vars.resolutionNotes,
      })
      const action = vars.status
        ? `service_request.${vars.status}`
        : "service_request.assigned"
      recordManagerEvent({
        action,
        entityType: "service_request",
        entityId: vars.id,
        reference: `${vars.tableLabel ?? "Counter"} · ${vars.type}`,
        reason: vars.resolutionNotes ?? null,
        detail: vars.assigneeName ? `Assigned to ${vars.assigneeName}` : null,
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
    },
  })
}

// ────────────────────────────────────────────────────────────────────────
// Floor (waiter floor state + manager overrides)
// ────────────────────────────────────────────────────────────────────────

export function useManagerFloor() {
  const floor = useFloorOverview()
  // Overrides live outside React Query; subscribe so blocks/cleaning show.
  const version = React.useSyncExternalStore(
    subscribeFloorOps,
    floorOpsVersion,
    () => 0
  )

  const snapshot = React.useMemo(
    () => ({
      version,
      // floor.sections changes on every poll (new array); version drives overrides.
      sections: floor.sections.map((section) => ({
        ...section,
        tables: section.tables.map((table) => {
          const override = getTableOverride(table.id)
          return {
            ...table,
            state: override?.status ?? table.state,
            assigneeId: getTableAssignee(table.id),
            overrideReason: override?.reason ?? null,
          }
        }),
      })),
    }),
    [floor.sections, version]
  )

  return {
    sections: snapshot.sections,
    isLoading: floor.isLoading,
    hasData: floor.hasData,
    error: floor.error,
  }
}

export function useManagerTableDetail(tableId: string) {
  const workspace = useTableWorkspace(tableId)
  const version = React.useSyncExternalStore(
    subscribeFloorOps,
    floorOpsVersion,
    () => 0
  )

  const snapshot = React.useMemo(
    () => ({
      version,
      override: getTableOverride(tableId),
      assigneeId: getTableAssignee(tableId),
    }),
    [tableId, version]
  )
  const events = useManagerEvents({ entityId: tableId, limit: 20 })

  return {
    ...workspace,
    override: snapshot.override,
    assigneeId: snapshot.assigneeId,
    events: events.data ?? [],
  }
}

export function useManagerFloorActions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (
      input:
        | { kind: "block"; tableId: string; tableLabel: string; reason: string }
        | { kind: "unblock"; tableId: string; tableLabel: string }
        | { kind: "cleaning"; tableId: string; tableLabel: string }
        | { kind: "cleaningDone"; tableId: string; tableLabel: string }
        | {
            kind: "reassign"
            tableId: string
            tableLabel: string
            assigneeId: string
            assigneeName: string
          }
    ) => {
      switch (input.kind) {
        case "block":
          return blockTable(input)
        case "unblock":
          return unblockTable(input.tableId, input.tableLabel)
        case "cleaning":
          return requestCleaning(input.tableId, input.tableLabel)
        case "cleaningDone":
          return completeCleaning(input.tableId, input.tableLabel)
        case "reassign":
          return reassignTable(input)
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qkeys.manager.events() })
    },
  })
}

// ────────────────────────────────────────────────────────────────────────
// Attention + metrics
// ────────────────────────────────────────────────────────────────────────

export function useManagerAttention() {
  const orders = useOrdersList({ limit: 100 })
  const requests = useServiceRequests({ limit: 100 })
  const floor = useManagerFloor()
  const now = useNow(30_000)

  const tables = React.useMemo(
    () => floor.sections.flatMap((section) => section.tables),
    [floor.sections]
  )

  const ready = now != null && !!orders.data && !!requests.data

  const metrics = React.useMemo<ManagerMetrics | null>(() => {
    if (!ready || now == null) return null
    return computeManagerMetrics({
      orders: orders.data?.items ?? [],
      requests: requests.data?.items ?? [],
      tables,
      now,
    })
  }, [ready, now, orders.data, requests.data, tables])

  const attention = React.useMemo<AttentionItem[]>(() => {
    if (!ready || now == null) return []
    return buildAttentionQueue({
      orders: orders.data?.items ?? [],
      requests: requests.data?.items ?? [],
      tables,
      now,
    })
  }, [ready, now, orders.data, requests.data, tables])

  return {
    metrics,
    attention,
    isLoading: orders.isLoading || requests.isLoading || floor.isLoading,
    error: (orders.error ?? requests.error ?? floor.error) as Error | null,
  }
}

// ────────────────────────────────────────────────────────────────────────
// Payments
// ────────────────────────────────────────────────────────────────────────

export function useManagerPayments() {
  const orders = useOrdersList({ limit: 100 })
  const summary = useSalesSummary()

  const overview = React.useMemo(() => {
    if (!summary.data) return null
    return paymentOverview({
      orders: orders.data?.items ?? [],
      summary: summary.data,
    })
  }, [orders.data, summary.data])

  const balances = React.useMemo(
    () => outstandingOrders(orders.data?.items ?? []),
    [orders.data]
  )

  return {
    overview,
    balances,
    isLoading: orders.isLoading || summary.isLoading,
    error: (orders.error ?? summary.error) as Error | null,
  }
}

// ────────────────────────────────────────────────────────────────────────
// Kitchen
// ────────────────────────────────────────────────────────────────────────

export function useManagerKitchen() {
  const queue = useKdsQueue()
  const now = useNow(15_000)

  const stations = React.useMemo(
    () => (now == null ? [] : stationLoad(queue.data?.orders ?? [], now)),
    [queue.data, now]
  )

  return {
    tickets: queue.data?.orders ?? [],
    stations,
    now,
    fetchedAt: queue.data?.fetchedAt ?? null,
    isLoading: queue.isLoading,
    error: queue.error as Error | null,
  }
}

// ────────────────────────────────────────────────────────────────────────
// Menu categories (monitor filters)
// ────────────────────────────────────────────────────────────────────────

export function useManagerCategories() {
  return useQuery({
    queryKey: [...qkeys.all, "manager", "categories"] as const,
    queryFn: async () =>
      mockCategories.map((category) => ({
        id: category.id,
        name: category.name,
      })),
    staleTime: 10 * 60_000,
  })
}

// ────────────────────────────────────────────────────────────────────────
// Staff (for reassignment pickers — no HR data)
// ────────────────────────────────────────────────────────────────────────

export function useManagerStaff() {
  return useQuery({
    queryKey: [...qkeys.all, "manager", "staff"] as const,
    queryFn: async () =>
      mockEmployees.map((employee) => ({
        id: employee.id,
        name: employee.displayName,
        role: employee.role,
      })),
    staleTime: 5 * 60_000,
  })
}
