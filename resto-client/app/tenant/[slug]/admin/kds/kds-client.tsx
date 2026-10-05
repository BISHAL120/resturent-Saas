"use client"

/**
 * KDS client — full ticket wall.
 *
 * Layout:
 *   - Station tabs row at the top (All / Kitchen / Grill / Cold / Bar / Dessert)
 *   - 3-column grid of ticket cards (responsive)
 *
 * Each card shows the order ref, table, total items, station, and an
 * age timer that turns amber at 30m and rose at 60m. Transition buttons
 * match `lib/api/_shared/order-state.ts`.
 */
import * as React from "react"

import { toast } from "sonner"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EmptyState } from "@/components/dashboard/empty-state"
import { OrderStatusPill } from "@/components/dashboard/status-pills"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { useTransitionOrder } from "@/components/dashboard/queries/orders"
import { useKdsQueue, type KdsOrder } from "@/components/dashboard/queries/kds"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import { cn } from "@/lib/utils"

type Station = "all" | "kitchen" | "grill" | "cold" | "bar" | "dessert"

const STATIONS: { id: Station; label: string }[] = [
  { id: "all", label: "All" },
  { id: "kitchen", label: "Kitchen" },
  { id: "grill", label: "Grill" },
  { id: "cold", label: "Cold" },
  { id: "bar", label: "Bar" },
  { id: "dessert", label: "Dessert" },
]

export function KdsClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  const [station, setStation] = React.useState<Station>("all")

  const queue = useKdsQueue({
    branchId,
    station: station === "all" ? undefined : station,
  })

  if (branchLoading) {
    return <div className="text-[13px] text-muted-foreground">Loading…</div>
  }
  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Create a branch from Settings to start using the KDS."
      />
    )
  }

  const orders = queue.data?.orders ?? []

  return (
    <div className="space-y-4">
      {/* Station tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {STATIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStation(s.id)}
            className={cn(
              "px-3 h-8 rounded-full text-[12px] font-medium border transition-colors",
              station === s.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
        <div className="ml-auto text-[11px] text-muted-foreground">
          {orders.length} ticket{orders.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* Ticket wall */}
      {queue.isLoading && orders.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl bg-card border border-border p-4 space-y-2"
            >
              <div className="h-4 w-24 rounded bg-muted animate-pulse" />
              <div className="h-3 w-16 rounded bg-muted animate-pulse" />
              <div className="h-12 rounded bg-muted animate-pulse" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="Kitchen is clear"
          description="No tickets match this station. New orders appear within seconds."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {orders.map((o) => (
            <TicketCard key={o.orderId} order={o} />
          ))}
        </div>
      )}
    </div>
  )
}

function TicketCard({ order }: { order: KdsOrder }) {
  const transition = useTransitionOrder()
  const items = order.items
  const stations = new Set(items.map((i) => i.station))

  const handleTransition = (toStatus: string) => {
    transition.mutate(
      { orderId: order.orderId, toStatus },
      {
        onSuccess: () => toast.success(`Order moved to ${toStatus}`),
        onError: (e) => toast.error((e as Error).message),
      },
    )
  }

  const canAccept = order.status === "submitted"
  const canPrepare = order.status === "accepted"
  const canReady = order.status === "preparing"

  return (
    <div className="rounded-2xl bg-card border border-border p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px]">
          <span className="font-mono font-semibold tracking-tight">
            #{order.publicReference?.slice(-4)}
          </span>
          <span className="text-muted-foreground">
            {order.tableLabel ?? "Takeaway"}
          </span>
        </div>
        <OrderStatusPill status={order.status} />
      </div>

      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          {Array.from(stations).map((s) => (
            <span
              key={s}
              className="rounded-full bg-muted px-1.5 py-0.5 uppercase tracking-wide text-[10px]"
            >
              {s}
            </span>
          ))}
        </div>
        <AgeTimer iso={order.placedAt} />
      </div>

      <Separator />

      <ul className="space-y-1.5">
        {items.map((it) => (
          <li key={it.id} className="text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span>
                <span className="font-mono text-muted-foreground mr-1.5">
                  {it.quantity}×
                </span>
                {it.name}
              </span>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {it.station}
              </span>
            </div>
            {it.modifiers.length > 0 && (
              <ul className="mt-0.5 ml-5 text-[11px] text-muted-foreground space-y-0.5">
                {it.modifiers.map((m, i) => (
                  <li key={i}>+ {m.name}</li>
                ))}
              </ul>
            )}
            {it.notes && (
              <div className="ml-5 text-[11px] text-muted-foreground italic">
                “{it.notes}”
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex items-center gap-2">
        {canAccept && (
          <Button
            size="sm"
            disabled={transition.isPending}
            onClick={() => handleTransition("accepted")}
            className="rounded-xl flex-1"
          >
            Accept
          </Button>
        )}
        {canPrepare && (
          <Button
            size="sm"
            disabled={transition.isPending}
            onClick={() => handleTransition("preparing")}
            className="rounded-xl flex-1"
          >
            Start
          </Button>
        )}
        {canReady && (
          <Button
            size="sm"
            disabled={transition.isPending}
            onClick={() => handleTransition("ready")}
            className="rounded-xl flex-1"
          >
            Ready
          </Button>
        )}
      </div>
    </div>
  )
}
