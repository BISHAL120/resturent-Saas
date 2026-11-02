"use client"

/**
 * Kitchen oversight (plan §5.3 landing) — read-only monitoring of ticket
 * age, backlog, station load and ready food. Managers never silently mark
 * dishes prepared or served; those events belong to the kitchen team.
 */
import { ChefHat, Flame, Timer, Utensils } from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { KpiCard, KpiSkeleton } from "@/components/dashboard/kpi-card"
import { OrderStatusPill } from "@/components/dashboard/status-pills"
import { STAGE_TARGET_MINUTES } from "@/lib/manager/attention"
import { cn } from "@/lib/utils"

import { useManagerKitchen } from "../queries/manager"

export function KitchenView() {
  const { tickets, stations, now, isLoading, error } = useManagerKitchen()

  const activeItems = tickets
    .filter(
      (ticket) => !["completed", "cancelled", "served"].includes(ticket.status)
    )
    .flatMap((ticket) => ticket.items)
  const readyItems = activeItems.filter(
    (item) => item.status === "ready"
  ).length
  const oldest = stations.reduce(
    (max, station) => Math.max(max, station.oldestMinutes),
    0
  )

  const sortedTickets = [...tickets].sort(
    (a, b) => new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime()
  )

  return (
    <div className="space-y-5 pt-1">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[13px] text-destructive"
        >
          Kitchen queue failed to load: {error.message}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {isLoading || !now ? (
          Array.from({ length: 4 }).map((_, index) => (
            <KpiSkeleton key={index} />
          ))
        ) : (
          <>
            <KpiCard
              label="Open tickets"
              value={tickets.length}
              tone="mint"
              icon={<ChefHat className="size-4" aria-hidden />}
              hint="All stations"
            />
            <KpiCard
              label="Items in progress"
              value={activeItems.length - readyItems}
              tone="amber"
              icon={<Flame className="size-4" aria-hidden />}
              hint="Submitted → preparing"
            />
            <KpiCard
              label="Ready to run"
              value={readyItems}
              tone={readyItems > 0 ? "sky" : "sage"}
              icon={<Utensils className="size-4" aria-hidden />}
              hint="Awaiting service handover"
            />
            <KpiCard
              label="Oldest ticket"
              value={oldest > 0 ? `${oldest}m` : "—"}
              tone={oldest > 20 ? "rose" : oldest > 10 ? "amber" : "sage"}
              icon={<Timer className="size-4" aria-hidden />}
              hint="From order placement"
            />
          </>
        )}
      </section>

      <EleraCard className="p-5">
        <h2 className="text-[14px] font-semibold tracking-tight">
          Station load
        </h2>
        {isLoading ? (
          <div
            className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4"
            aria-hidden
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        ) : stations.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted-foreground">
            No open tickets across any station.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {stations.map((station) => (
              <div
                key={station.station}
                className="rounded-xl border border-border bg-muted/40 p-3"
              >
                <div className="text-[13px] font-medium">{station.station}</div>
                <div className="mt-1 text-[12px] text-muted-foreground tabular-nums">
                  {station.items} items · {station.tickets} tickets
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px]">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium tabular-nums",
                      station.oldestMinutes > 20
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
                        : station.oldestMinutes > 10
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                          : "bg-muted text-muted-foreground"
                    )}
                  >
                    oldest {station.oldestMinutes}m
                  </span>
                  {station.readyItems > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                      {station.readyItems} ready
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </EleraCard>

      <section>
        <h2 className="mb-3 text-[14px] font-semibold tracking-tight">
          Tickets · oldest first
        </h2>
        {isLoading ? (
          <div className="grid gap-3 xl:grid-cols-2" aria-hidden>
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-40 animate-pulse rounded-2xl bg-muted"
              />
            ))}
          </div>
        ) : sortedTickets.length === 0 ? (
          <EleraCard className="p-6 text-center text-[13px] text-muted-foreground">
            The kitchen queue is clear.
          </EleraCard>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {sortedTickets.map((ticket) => {
              const target = STAGE_TARGET_MINUTES[ticket.status]
              const age = now
                ? Math.floor(
                    (now - new Date(ticket.placedAt).getTime()) / 60_000
                  )
                : 0
              const breached = target != null && age > target
              return (
                <EleraCard key={ticket.orderId} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold">
                        {ticket.publicReference}
                      </span>
                      <OrderStatusPill status={ticket.status} />
                    </div>
                    <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                      <span>{ticket.tableLabel ?? "Counter"}</span>
                      <AgeTimer
                        iso={ticket.placedAt}
                        warnAtMin={10}
                        dangerAtMin={20}
                      />
                    </div>
                  </div>
                  {breached && (
                    <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-200">
                      Late by {age - (target ?? 0)}m — {ticket.status} target is{" "}
                      {target}m
                    </p>
                  )}
                  <ul className="mt-3 space-y-1.5">
                    {ticket.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px]">
                            {item.quantity} × {item.name}
                          </div>
                          {item.notes && (
                            <div className="text-[11px] text-muted-foreground italic">
                              “{item.notes}”
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{item.station}</span>
                          <OrderStatusPill status={item.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </EleraCard>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
