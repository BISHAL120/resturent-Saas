"use client"

/**
 * Orders — live queue and history (plan §5.2).
 *
 * Phase 1 covers dine-in; pickup/delivery rows are visible for continuity
 * but their channel workflows land in a later phase. Filters preserve while
 * a detail slide-over is open and details support direct navigation.
 */
import * as React from "react"

import { useSearchParams } from "next/navigation"

import { AgeTimer } from "@/components/dashboard/age-timer"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/components/dashboard/status-pills"
import {
  useOrdersList,
  type OrderListItem,
} from "@/components/dashboard/queries/orders"
import {
  getOrderEta,
  orderEtaVersion,
  subscribeOrderEta,
} from "@/lib/manager/eta"
import { useNow } from "@/lib/manager/use-now"
import { formatClock, usd } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import { OrderDetailPanel } from "./order-detail-panel"

const LIVE_STATUSES = [
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
]
const HISTORY_STATUSES = ["completed", "cancelled", "rejected"]

const LIVE_STATUS_FILTERS = [
  { id: "all", label: "All active" },
  { id: "submitted", label: "Needs acceptance" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "served", label: "Served" },
]

const HISTORY_STATUS_FILTERS = [
  { id: "all", label: "All outcomes" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "rejected", label: "Rejected" },
]

const CHANNEL_FILTERS = [
  { id: "all", label: "All channels" },
  { id: "dine_in", label: "Dine-in" },
  { id: "takeout", label: "Pickup" },
  { id: "delivery", label: "Delivery" },
]

export function OrdersView({
  mode,
  initialOrderId,
}: {
  mode: "live" | "history"
  initialOrderId?: string
}) {
  const searchParams = useSearchParams()
  const searchParamRef = searchParams.get("ref") ?? ""
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [channel, setChannel] = React.useState("all")
  const [range, setRange] = React.useState<"today" | "7d" | "all">("all")
  const [search, setSearch] = React.useState(searchParamRef)
  const [openOrderId, setOpenOrderId] = React.useState<string | null>(
    initialOrderId ?? null
  )

  const orders = useOrdersList({ limit: 100 })
  const now = useNow(60_000)
  // Subscribe once so ETA overrides show on rows without a hook per row.
  const etaVersion = React.useSyncExternalStore(
    subscribeOrderEta,
    orderEtaVersion,
    () => 0
  )

  const base = React.useMemo(
    () =>
      (orders.data?.items ?? []).filter((order) =>
        mode === "live"
          ? LIVE_STATUSES.includes(order.status)
          : HISTORY_STATUSES.includes(order.status)
      ),
    [orders.data, mode]
  )

  // Snapshot object reads `etaVersion` so overrides refresh on every change.
  const etaSnapshot = React.useMemo(() => {
    const map = new Map<string, { minutes: number }>()
    for (const order of orders.data?.items ?? []) {
      const eta = getOrderEta(order.id)
      if (eta) map.set(order.id, eta)
    }
    return { etaVersion, map }
  }, [orders.data, etaVersion])
  const etaByOrder = etaSnapshot.map

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    return base.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false
      if (channel !== "all" && order.orderingMode !== channel) return false
      if (mode === "history" && range !== "all" && now != null) {
        const at = new Date(order.completedAt ?? order.placedAt).getTime()
        const windowMs = range === "today" ? 86_400_000 : 7 * 86_400_000
        if (now - at > windowMs) return false
      }
      if (query) {
        const haystack =
          `${order.publicReference} ${order.tableLabel ?? ""}`.toLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    })
  }, [base, statusFilter, channel, search, range, mode, now])

  const columns = React.useMemo<DataTableColumn<OrderListItem>[]>(
    () => [
      {
        id: "reference",
        header: "Reference",
        cell: (order) => (
          <div>
            <div className="font-medium">{order.publicReference}</div>
            <div className="text-[11px] text-muted-foreground">
              {formatClock(order.placedAt)}
            </div>
          </div>
        ),
        sortValue: (order) => order.publicReference,
      },
      {
        id: "table",
        header: "Table / channel",
        cell: (order) => (
          <div>
            <div>{order.tableLabel ?? "Counter"}</div>
            <div className="text-[11px] text-muted-foreground capitalize">
              {order.orderingMode.replace("_", " ")}
            </div>
          </div>
        ),
        sortValue: (order) => order.tableLabel ?? "",
      },
      {
        id: "status",
        header: "Status",
        cell: (order) => <OrderStatusPill status={order.status} />,
        sortValue: (order) => order.status,
      },
      {
        id: "payment",
        header: "Payment",
        cell: (order) => <PaymentStatusPill status={order.paymentStatus} />,
        sortValue: (order) => order.paymentStatus,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        cell: (order) => order._count?.items ?? order.items?.length ?? 0,
        sortValue: (order) => order._count?.items ?? order.items?.length ?? 0,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        cell: (order) => usd(order.total),
        sortValue: (order) => order.total,
      },
      {
        id: "eta",
        header: "ETA",
        align: "right",
        cell: (order) => {
          const eta = etaByOrder.get(order.id)
          return eta ? (
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-900/40 dark:text-sky-200">
              +{eta.minutes}m
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        },
      },
      {
        id: "age",
        header: "Age",
        align: "right",
        cell: (order) => (
          <AgeTimer iso={order.placedAt} warnAtMin={10} dangerAtMin={20} />
        ),
        sortValue: (order) => new Date(order.placedAt).getTime(),
      },
    ],
    [etaByOrder]
  )

  const statusFilters =
    mode === "live" ? LIVE_STATUS_FILTERS : HISTORY_STATUS_FILTERS

  return (
    <div className="space-y-4 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        {statusFilters.map((filter) => (
          <FilterChip
            key={filter.id}
            active={statusFilter === filter.id}
            onClick={() => setStatusFilter(filter.id)}
          >
            {filter.label}
          </FilterChip>
        ))}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        {CHANNEL_FILTERS.map((filter) => (
          <FilterChip
            key={filter.id}
            active={channel === filter.id}
            onClick={() => setChannel(filter.id)}
          >
            {filter.label}
          </FilterChip>
        ))}
        {mode === "history" && (
          <>
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            {(["today", "7d", "all"] as const).map((option) => (
              <FilterChip
                key={option}
                active={range === option}
                onClick={() => setRange(option)}
              >
                {option === "today"
                  ? "Today"
                  : option === "7d"
                    ? "7 days"
                    : "All time"}
              </FilterChip>
            ))}
          </>
        )}
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search reference or table…"
          className="ml-auto h-9 w-full max-w-[260px] rounded-xl border border-border bg-card px-3 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <p className="text-[11px] text-muted-foreground">
        {mode === "live"
          ? "Phase 1 covers dine-in service; pickup/delivery channel workflows arrive in a later phase."
          : `Showing ${filtered.length} of ${base.length} closed orders · export is permission-controlled and lands with reports.`}
      </p>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowId={(order) => order.id}
        onRowClick={(order) => setOpenOrderId(order.id)}
        loading={orders.isLoading}
        defaultSort={{ id: "age", dir: "desc" }}
        emptyState={
          <EmptyState
            title={mode === "live" ? "No live orders" : "No matching orders"}
            description={
              mode === "live"
                ? "New dine-in orders from the storefront or waiter app will appear here."
                : "Try a wider date range or clear the filters."
            }
          />
        }
      />

      {openOrderId && (
        <OrderDetailPanel
          orderId={openOrderId}
          onClose={() => setOpenOrderId(null)}
        />
      )}
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
        active
          ? "border-transparent bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  )
}
