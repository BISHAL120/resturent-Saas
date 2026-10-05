"use client"

/**
 * Orders client — list, filter, slide-over detail.
 *
 * Polls `/api/orders` every 5s. Status filter is a row of pill buttons
 * (All / Active / Completed / Cancelled). Clicking a row opens a slide-over
 * showing the order's items, payments, and transition history.
 */
import * as React from "react"

import { toast } from "sonner"

import { AgeTimer } from "@/components/dashboard/age-timer"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { SlideOver } from "@/components/dashboard/slide-over"
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/components/dashboard/status-pills"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  useOrderDetail,
  useOrdersList,
  useTransitionOrder,
  type OrderListItem,
} from "@/components/dashboard/queries/orders"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import { EmptyState } from "@/components/dashboard/empty-state"
import { cn } from "@/lib/utils"

type Filter = "all" | "active" | "completed" | "cancelled"

const FILTER_TABS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
]

const ACTIVE = new Set([
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
])

function formatMoneyMinor(minor: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(0)}`
  }
}

function passesFilter(item: OrderListItem, filter: Filter): boolean {
  if (filter === "all") return true
  if (filter === "active") return ACTIVE.has(item.status)
  if (filter === "completed") return item.status === "completed"
  if (filter === "cancelled")
    return item.status === "cancelled" || item.status === "rejected"
  return true
}

export function OrdersClient({ initialOpenId }: { initialOpenId?: string } = {}) {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  const [filter, setFilter] = React.useState<Filter>("active")
  const [openId, setOpenId] = React.useState<string | null>(initialOpenId ?? null)

  const list = useOrdersList({ branchId, limit: 100 })

  const filtered = React.useMemo(() => {
    const items = list.data?.items ?? []
    return items.filter((i) => passesFilter(i, filter))
  }, [list.data, filter])

  const counts = React.useMemo(() => {
    const items = list.data?.items ?? []
    return {
      all: items.length,
      active: items.filter((i) => ACTIVE.has(i.status)).length,
      completed: items.filter((i) => i.status === "completed").length,
      cancelled: items.filter(
        (i) => i.status === "cancelled" || i.status === "rejected",
      ).length,
    }
  }, [list.data])

  const columns = React.useMemo<Array<DataTableColumn<OrderListItem>>>(
    () => [
      {
        id: "ref",
        header: "Ref",
        cell: (r) => (
          <span className="font-mono text-[12px]">
            #{r.publicReference?.slice(-6) ?? "······"}
          </span>
        ),
        sortValue: (r) => r.publicReference,
      },
      {
        id: "table",
        header: "Table",
        cell: (r) => r.tableLabel ?? <span className="text-muted-foreground">Takeaway</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <div className="flex items-center gap-1.5">
            <OrderStatusPill status={r.status} />
            <PaymentStatusPill status={r.paymentStatus} />
          </div>
        ),
        disableSort: true,
      },
      {
        id: "items",
        header: "Items",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums">{r._count?.items ?? 0}</span>
        ),
        sortValue: (r) => r._count?.items ?? 0,
      },
      {
        id: "total",
        header: "Total",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums font-medium">
            {formatMoneyMinor(Number(r.total ?? 0), r.branch?.currency ?? "USD")}
          </span>
        ),
        sortValue: (r) => Number(r.total ?? 0),
      },
      {
        id: "placed",
        header: "Placed",
        align: "right",
        cell: (r) => <AgeTimer iso={r.placedAt} />,
        sortValue: (r) => r.placedAt,
      },
    ],
    [],
  )

  if (branchLoading) {
    return (
      <DataTable
        columns={columns}
        rows={[]}
        loading
        emptyState={<EmptyState title="Loading…" />}
      />
    )
  }

  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Create a branch from Settings to start taking orders."
      />
    )
  }

  return (
    <div className="space-y-4">
      {/* Filter pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {FILTER_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={cn(
              "px-3 h-8 rounded-full text-[12px] font-medium border transition-colors",
              filter === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}{" "}
            <span className="ml-1 opacity-70 tabular-nums">{counts[t.id]}</span>
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={list.isLoading}
        onRowClick={(r) => setOpenId(r.id)}
        getRowId={(r) => r.id}
        defaultSort={{ id: "placed", dir: "desc" }}
        emptyState={
          <EmptyState
            title={filter === "active" ? "No active orders" : "No orders here"}
            description={
              filter === "active"
                ? "When guests place orders, they'll show up here in real time."
                : "Try a different filter or wait for new orders."
            }
          />
        }
      />

      <OrderDetailSlideOver
        orderId={openId}
        onClose={() => setOpenId(null)}
      />
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Detail slide-over
// ────────────────────────────────────────────────────────────────────────

const NEXT_TRANSITIONS: Record<
  string,
  Array<{ to: string; label: string; tone: "mint" | "rose" }>
> = {
  submitted: [
    { to: "accepted", label: "Accept", tone: "mint" },
    { to: "rejected", label: "Reject", tone: "rose" },
    { to: "cancelled", label: "Cancel", tone: "rose" },
  ],
  accepted: [
    { to: "preparing", label: "Start preparing", tone: "mint" },
    { to: "cancelled", label: "Cancel", tone: "rose" },
  ],
  preparing: [
    { to: "ready", label: "Mark ready", tone: "mint" },
    { to: "cancelled", label: "Cancel", tone: "rose" },
  ],
  ready: [
    { to: "served", label: "Mark served", tone: "mint" },
    { to: "cancelled", label: "Cancel", tone: "rose" },
  ],
  served: [{ to: "completed", label: "Complete", tone: "mint" }],
}

function OrderDetailSlideOver({
  orderId,
  onClose,
}: {
  orderId: string | null
  onClose: () => void
}) {
  const detail = useOrderDetail(orderId)
  const transition = useTransitionOrder()

  const handleTransition = React.useCallback(
    (toStatus: string) => {
      if (!orderId) return
      transition.mutate(
        { orderId, toStatus },
        {
          onSuccess: () => toast.success(`Moved to ${toStatus}`),
          onError: (e) => toast.error((e as Error).message),
        },
      )
    },
    [orderId, transition],
  )

  return (
    <SlideOver
      open={!!orderId}
      onOpenChange={(o) => !o && onClose()}
      title={
        detail.data ? (
          <div className="flex items-center gap-2">
            <span className="font-mono">
              #{detail.data.publicReference?.slice(-6)}
            </span>
            <OrderStatusPill status={detail.data.status} />
          </div>
        ) : (
          "Order"
        )
      }
      subtitle={
        detail.data
          ? `${detail.data.tableLabel ?? "Takeaway"} · ${formatMoneyMinor(
              Number(detail.data.total),
              detail.data.branch?.currency ?? "USD",
            )}`
          : "Loading…"
      }
      footer={
        detail.data ? (
          <div className="flex items-center justify-between gap-2 w-full">
            <Button
              variant="ghost"
              className="rounded-xl"
              onClick={onClose}
            >
              Close
            </Button>
            <div className="flex items-center gap-1.5">
              {(NEXT_TRANSITIONS[detail.data.status] ?? []).map((t) => (
                <Button
                  key={t.to}
                  size="sm"
                  disabled={transition.isPending}
                  onClick={() => handleTransition(t.to)}
                  className={cn(
                    "rounded-xl",
                    t.tone === "rose" && "bg-rose-600 hover:bg-rose-700",
                  )}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null
      }
    >
      {detail.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : !detail.data ? (
        <EmptyState title="Order not found" />
      ) : (
        <div className="space-y-5">
          {/* Meta */}
          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <div className="text-muted-foreground">Placed</div>
              <div>{new Date(detail.data.placedAt).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Channel</div>
              <div className="capitalize">
                {detail.data.orderingMode?.replace("_", " ") ?? "—"}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Payment</div>
              <div>
                <PaymentStatusPill status={detail.data.paymentStatus} />
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Total</div>
              <div className="font-semibold tabular-nums">
                {formatMoneyMinor(
                  Number(detail.data.total),
                  detail.data.branch?.currency ?? "USD",
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Items */}
          <div>
            <div className="text-[13px] font-semibold tracking-tight mb-2">
              Items
            </div>
            <ul className="space-y-2">
              {detail.data.items.map((it) => (
                <li
                  key={it.id}
                  className="rounded-xl border border-border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[13px]">
                      <span className="font-mono text-muted-foreground mr-1.5">
                        {it.quantity}×
                      </span>
                      {it.name}
                    </div>
                    <div className="text-[12px] tabular-nums text-muted-foreground">
                      {formatMoneyMinor(it.lineTotal)}
                    </div>
                  </div>
                  {it.modifiers.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                      {it.modifiers.map((m, i) => (
                        <li key={i}>+ {m.name}</li>
                      ))}
                    </ul>
                  )}
                  {it.notes && (
                    <div className="mt-1 text-[11px] text-muted-foreground italic">
                      “{it.notes}”
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Payments */}
          {detail.data.payments.length > 0 && (
            <>
              <Separator />
              <div>
                <div className="text-[13px] font-semibold tracking-tight mb-2">
                  Payments
                </div>
                <ul className="space-y-1.5 text-[12px]">
                  {detail.data.payments.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="capitalize">
                        {p.method.replace("_", " ")}
                      </span>
                      <span className="capitalize text-muted-foreground">
                        {p.status}
                      </span>
                      <span className="tabular-nums">
                        {formatMoneyMinor(p.amount, p.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* Timeline */}
          <Separator />
          <div>
            <div className="text-[13px] font-semibold tracking-tight mb-2">
              Timeline
            </div>
            <ol className="space-y-2">
              {detail.data.transitions.map((t) => (
                <li key={t.id} className="flex items-start gap-2 text-[12px]">
                  <div className="size-1.5 rounded-full bg-primary mt-1.5" />
                  <div className="flex-1">
                    <div>
                      <span className="font-medium">{t.toStatus}</span>
                      {t.fromStatus && (
                        <span className="text-muted-foreground">
                          {" "}
                          from {t.fromStatus}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(t.createdAt).toLocaleString()} · {t.actorType}
                      {t.reason ? ` · ${t.reason}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </SlideOver>
  )
}
