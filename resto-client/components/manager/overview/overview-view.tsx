"use client"

/**
 * Manager overview — the operational command center (plan §5.1).
 *
 * Attention queue first, then live metrics, kitchen/floor snapshots and the
 * shift summary. Collections and outstanding balances are shown separately
 * from sales, per the plan's metric rules.
 */
import {
  Banknote,
  BellRing,
  ChefHat,
  ClipboardList,
  Timer,
  Users,
} from "lucide-react"

import { EleraCard } from "@/components/dashboard/elera-shell"
import { KpiCard, KpiSkeleton } from "@/components/dashboard/kpi-card"
import { formatBusinessDate, usd, usdCompact } from "@/lib/manager/format"
import { useNow } from "@/lib/manager/use-now"

import {
  useManagerAttention,
  useManagerKitchen,
  useManagerPayments,
  useManagerFloor,
} from "../queries/manager"
import { AttentionQueue } from "./attention-queue"

export function OverviewView() {
  const { metrics, attention, isLoading, error } = useManagerAttention()
  const kitchen = useManagerKitchen()
  const payments = useManagerPayments()
  const floor = useManagerFloor()
  const now = useNow(60_000)

  const loading = isLoading || metrics == null
  const floorTables = floor.sections.flatMap((section) => section.tables)
  const available = floorTables.filter((t) => t.state === "available").length
  const blocked = floorTables.filter((t) =>
    ["blocked", "cleaning"].includes(t.state)
  ).length

  return (
    <div className="space-y-5 pt-1">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[13px] text-destructive"
        >
          Some live data failed to load: {error.message}
        </div>
      )}

      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <KpiSkeleton key={index} />
          ))
        ) : (
          <>
            <KpiCard
              label="Active orders"
              value={metrics.activeOrders}
              tone="mint"
              icon={<ClipboardList className="size-4" aria-hidden />}
              hint="Draft → served, all channels"
            />
            <KpiCard
              label="Late tickets"
              value={metrics.lateOrders}
              tone={metrics.lateOrders > 0 ? "rose" : "sage"}
              icon={<Timer className="size-4" aria-hidden />}
              hint="Past stage targets"
            />
            <KpiCard
              label="Ready to serve"
              value={metrics.readyAwaitingService}
              tone={metrics.readyAwaitingService > 0 ? "amber" : "sage"}
              icon={<ChefHat className="size-4" aria-hidden />}
              hint="Dishes without a handover"
            />
            <KpiCard
              label="Open calls"
              value={metrics.openCalls}
              tone={metrics.overdueCalls > 0 ? "rose" : "sky"}
              icon={<BellRing className="size-4" aria-hidden />}
              hint={
                metrics.overdueCalls > 0
                  ? `${metrics.overdueCalls} overdue (>10m)`
                  : "None overdue"
              }
            />
            <KpiCard
              label="Occupied tables"
              value={metrics.occupiedTables}
              tone="violet"
              icon={<Users className="size-4" aria-hidden />}
              hint={`${available} available · ${blocked} blocked/cleaning`}
            />
            <KpiCard
              label="Outstanding balance"
              value={usdCompact(metrics.outstandingMinor)}
              tone={metrics.outstandingMinor > 0 ? "amber" : "sage"}
              icon={<Banknote className="size-4" aria-hidden />}
              hint={`${payments.balances.length} open balances`}
            />
          </>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <AttentionQueue items={attention} loading={loading} />

        <div className="space-y-5">
          {/* Kitchen snapshot */}
          <EleraCard className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Kitchen load
              </h2>
              <span className="text-[12px] text-muted-foreground">
                {kitchen.tickets.length} open tickets
              </span>
            </div>
            {kitchen.isLoading ? (
              <div className="mt-3 space-y-2" aria-hidden>
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-9 animate-pulse rounded-xl bg-muted"
                  />
                ))}
              </div>
            ) : kitchen.stations.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted-foreground">
                Kitchen queue is clear.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {kitchen.stations.slice(0, 4).map((station) => (
                  <li
                    key={station.station}
                    className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2"
                  >
                    <span className="text-[13px] font-medium">
                      {station.station}
                    </span>
                    <span className="text-[12px] text-muted-foreground tabular-nums">
                      {station.items} items · oldest {station.oldestMinutes}m
                      {station.readyItems > 0 && (
                        <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                          {station.readyItems} ready
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </EleraCard>

          {/* Shift summary */}
          <EleraCard className="p-5">
            <h2 className="text-[14px] font-semibold tracking-tight">
              Current shift
            </h2>
            <dl className="mt-3 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Business date</dt>
                <dd className="font-medium">
                  {now == null ? "—" : formatBusinessDate(now)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Collected (24h)</dt>
                <dd className="font-medium tabular-nums">
                  {payments.overview
                    ? usd(payments.overview.capturedMinor)
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Refunds (24h)</dt>
                <dd className="font-medium tabular-nums">
                  {payments.overview
                    ? usd(payments.overview.refundsMinor)
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Floor</dt>
                <dd className="font-medium">
                  {metrics ? `${metrics.occupiedTables} seated` : "—"}
                </dd>
              </div>
            </dl>
            <p className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
              Mock live data · refreshes every few seconds · nothing persists
              across reloads yet
            </p>
          </EleraCard>
        </div>
      </div>
    </div>
  )
}
