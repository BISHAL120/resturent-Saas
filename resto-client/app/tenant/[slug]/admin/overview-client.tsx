/**
 * Overview — client component.
 *
 * Hydrates with `initial` data from the server and starts polling:
 *   - KPIs (sales summary): every 30s
 *   - KDS queue + open orders: every 5s
 *   - Low-stock ingredients: every 60s
 *
 * The server already passed data so the first paint is instant; this
 * component's job is to keep it fresh without a hard navigation.
 *
 * Visual structure:
 *   1. Greeting header (time-aware — "Good morning, …")
 *   2. KPI strip (4 cards)
 *   3. Net sales area chart
 *   4. Two side-by-side cards: Active orders / KDS queue
 *   5. Low stock strip
 *   6. Error banner (if any initial fetch failed)
 */
"use client"

import * as React from "react"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { ChartCard, CHART_PALETTE } from "@/components/dashboard/chart-card"
import { EmptyState } from "@/components/dashboard/empty-state"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { qkeys } from "@/lib/api/client"
import {
  mockIngredients,
  mockKdsOrders,
  mockOrders,
  mockSalesSummary,
} from "@/lib/mock-data"
import { cn } from "@/lib/utils"

import type {
  Ingredient,
  KdsOrder,
  OrderRow,
  OverviewInitial,
  SalesSummary,
} from "./page"

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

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

function greetingForHour(h: number): string {
  if (h < 5) return "Good night"
  if (h < 12) return "Good morning"
  if (h < 17) return "Good afternoon"
  return "Good evening"
}

function firstName(name: string, email: string): string {
  if (name) return name.split(/\s+/)[0]!
  if (email) return email.split("@")[0]!
  return "there"
}

const ACTIVE_ORDER_STATUSES = new Set([
  "draft",
  "submitted",
  "accepted",
  "preparing",
  "ready",
  "served",
])

const ORDER_STATUS_TONE: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  draft: {
    label: "Draft",
    bg: "bg-muted",
    text: "text-muted-foreground",
  },
  submitted: {
    label: "New",
    bg: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
    text: "",
  },
  accepted: {
    label: "Accepted",
    bg: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200",
    text: "",
  },
  preparing: {
    label: "Preparing",
    bg: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
    text: "",
  },
  ready: {
    label: "Ready",
    bg: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
    text: "",
  },
  served: {
    label: "Served",
    bg: "bg-emerald-200/70 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
    text: "",
  },
  completed: {
    label: "Completed",
    bg: "bg-primary text-primary-foreground",
    text: "",
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
    text: "",
  },
  rejected: {
    label: "Rejected",
    bg: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
    text: "",
  },
}

function orderStatusTone(status: string) {
  return (
    ORDER_STATUS_TONE[status] ?? {
      label: status,
      bg: "bg-muted text-muted-foreground",
      text: "",
    }
  )
}

function paymentTone(p: string): { label: string; cls: string } {
  switch (p) {
    case "paid":
      return {
        label: "Paid",
        cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
      }
    case "unpaid":
      return {
        label: "Unpaid",
        cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
      }
    case "pending":
    case "authorized":
      return {
        label: p === "pending" ? "Pending" : "Authorized",
        cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
      }
    case "refunded":
    case "partially_refunded":
      return {
        label: p === "refunded" ? "Refunded" : "Partial refund",
        cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
      }
    case "failed":
      return {
        label: "Failed",
        cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
      }
    default:
      return { label: p, cls: "bg-muted text-muted-foreground" }
  }
}

function ageMinutes(iso: string): number {
  const t = new Date(iso).getTime()
  return Math.max(0, Math.floor((Date.now() - t) / 60000))
}

function fmtAge(min: number): string {
  if (min < 1) return "now"
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

// ────────────────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────────────────

export function DashboardOverviewClient({
  initial,
}: {
  initial: OverviewInitial
}) {
  const branchId = initial.branchId

  // Phase 1: the operational APIs aren't shipped, so the "live" queries read
  // the shared mock store. Polling still re-reads it, which keeps this screen
  // in sync with mock mutations made from Orders / KDS / Inventory.

  // Sales / KPI — slow poll (30s)
  const salesQuery = useQuery({
    queryKey: qkeys.overview.today(),
    queryFn: async (): Promise<SalesSummary> => mockSalesSummary,
    enabled: !!branchId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    initialData: initial.sales ?? undefined,
  })

  // Open orders — fast poll (5s)
  const ordersQuery = useQuery({
    queryKey: qkeys.orders.list({ branchId }),
    queryFn: async (): Promise<{ items: OrderRow[] }> => ({
      items: mockOrders as OrderRow[],
    }),
    enabled: !!branchId,
    refetchInterval: 5_000,
    initialData: { items: initial.openOrders },
    select: (data) => ({
      items: (data.items ?? []).filter((o) =>
        ACTIVE_ORDER_STATUSES.has(o.status),
      ),
    }),
  })

  // KDS — fast poll (5s)
  const kdsQuery = useQuery({
    queryKey: qkeys.kds.list({ branchId }),
    queryFn: async (): Promise<{ orders: KdsOrder[] }> => ({
      orders: mockKdsOrders as KdsOrder[],
    }),
    enabled: !!branchId,
    refetchInterval: 5_000,
    initialData: { orders: initial.kdsOrders },
  })

  // Low stock — slow poll (60s)
  const lowStockQuery = useQuery({
    queryKey: qkeys.inventory.ingredients({ branchId, lowStock: true }),
    queryFn: async (): Promise<Ingredient[]> => mockIngredients,
    enabled: !!branchId,
    refetchInterval: 60_000,
    initialData: initial.lowStock,
    select: (rows) => (rows ?? []).slice(0, 6),
  })

  // ── Derived state ──
  const sales = salesQuery.data ?? initial.sales
  const orders = ordersQuery.data?.items ?? initial.openOrders
  const kds = kdsQuery.data?.orders ?? initial.kdsOrders
  const lowStock = lowStockQuery.data ?? initial.lowStock

  // Time-dependent text is only computed after mount (inside a timer
  // callback) so the server HTML can't mismatch hydration.
  const greetingName = firstName(initial.userName, initial.userEmail)
  const [hour, setHour] = React.useState<number | null>(null)
  React.useEffect(() => {
    const t = setTimeout(() => setHour(new Date().getHours()), 0)
    return () => clearTimeout(t)
  }, [])
  const greeting =
    hour == null
      ? `Welcome, ${greetingName}`
      : `${greetingForHour(hour)}, ${greetingName}`

  const currency = "USD"
  const kpis = React.useMemo(() => {
    return [
      {
        label: "Net sales today",
        value: sales
          ? formatMoneyMinor(sales.orders.netMinor, currency)
          : "—",
        delta: sales ? `${sales.orders.count} orders` : undefined,
        deltaTone: "flat" as const,
        tone: "mint" as const,
        icon: <MoneyIcon />,
      },
      {
        label: "Avg ticket",
        value: sales
          ? formatMoneyMinor(sales.orders.avgMinor, currency)
          : "—",
        delta: sales
          ? `${sales.refunds.count} refunds · ${formatMoneyMinor(
              sales.refunds.totalMinor,
              currency,
            )}`
          : undefined,
        deltaTone: "flat" as const,
        tone: "sky" as const,
        icon: <TicketIcon />,
      },
      {
        label: "Captured payments",
        value: sales
          ? formatMoneyMinor(sales.payments.capturedMinor, currency)
          : "—",
        delta: sales ? `${sales.payments.count} txns` : undefined,
        deltaTone: "flat" as const,
        tone: "sage" as const,
        icon: <CardIcon />,
      },
      {
        label: "Open orders",
        value: orders.length,
        delta: kds.length
          ? `${kds.length} in kitchen`
          : "kitchen clear",
        deltaTone: "flat" as const,
        tone: "amber" as const,
        icon: <BellIcon />,
      },
    ]
  }, [sales, orders.length, kds.length, currency])

  // Synthetic 12-hour series for the chart — when there's no per-hour
  // endpoint, derive bars from sales totals + a fixed curve.
  const chartData = React.useMemo(() => {
    return buildHourlySeries(sales)
  }, [sales])

  return (
    <div className="space-y-5">
      {/* Greeting + error banner */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight">
            {greeting}
          </h2>
          <p className="text-[13px] text-muted-foreground mt-1">
            Here&apos;s how the floor looks right now.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="rounded-full">
            {branchId ? "Live" : "No branch"}
          </Badge>
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/admin/orders">View orders</Link>
          </Button>
        </div>
      </div>

      {initial.error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-4 py-2.5 text-[12px] text-amber-900 dark:text-amber-200">
          Some data couldn&apos;t load:{" "}
          <span className="font-mono">{initial.error}</span> — the page is
          showing partial data.
        </div>
      )}

      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <KpiCard
            key={k.label}
            label={k.label}
            value={k.value}
            delta={k.delta}
            deltaTone={k.deltaTone}
            tone={k.tone}
            icon={k.icon}
          />
        ))}
      </div>

      {/* Sales chart */}
      <ChartCard
        title="Net sales"
        subtitle="Today · estimated from captured payments"
        data={chartData}
        kind="area"
        height={240}
      />

      {/* Two-column: active orders + KDS queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <OrdersCard orders={orders} currency={currency} />
        <KdsCard kdsOrders={kds} />
      </div>

      {/* Low stock */}
      <LowStockCard items={lowStock} />
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Sub-cards
// ────────────────────────────────────────────────────────────────────────

function OrdersCard({
  orders,
  currency,
}: {
  orders: OrderRow[]
  currency: string
}) {
  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[14px] font-semibold tracking-tight">
            Active orders
          </div>
          <div className="text-[12px] text-muted-foreground mt-0.5">
            Open right now · last 8
          </div>
        </div>
        <Button asChild variant="ghost" className="rounded-xl text-[12px]">
          <Link href="/admin/orders">All orders →</Link>
        </Button>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={<InboxIcon />}
          title="No active orders"
          description="When orders come in, they'll show up here in real time."
        />
      ) : (
        <ul className="divide-y divide-border -mx-2">
          {orders.map((o) => {
            const tone = orderStatusTone(o.status)
            const pay = paymentTone(o.paymentStatus)
            return (
              <li
                key={o.id}
                className="px-2 py-2.5 flex items-center gap-3 hover:bg-muted/50 rounded-lg"
              >
                <div className="size-9 rounded-xl bg-muted grid place-items-center font-mono text-[11px] text-muted-foreground">
                  {o.publicReference?.slice(-3) ?? "···"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="font-medium truncate">
                      {o.tableLabel ?? "Takeaway"}
                    </span>
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-medium", tone.bg, tone.text)}>
                      {tone.label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                        pay.cls,
                      )}
                    >
                      {pay.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {o._count?.items ?? 0} item{o._count?.items === 1 ? "" : "s"} ·
                    placed {fmtAge(ageMinutes(o.placedAt))} ago
                  </div>
                </div>
                <div className="text-[13px] font-semibold tabular-nums">
                  {formatMoneyMinor(Number(o.total ?? 0), currency)}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function KdsCard({ kdsOrders }: { kdsOrders: KdsOrder[] }) {
  const totalItems = React.useMemo(
    () => kdsOrders.reduce((s, o) => s + o.items.length, 0),
    [kdsOrders],
  )
  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[14px] font-semibold tracking-tight">
            Kitchen queue
          </div>
          <div className="text-[12px] text-muted-foreground mt-0.5">
            {kdsOrders.length} ticket{kdsOrders.length === 1 ? "" : "s"} ·{" "}
            {totalItems} item{totalItems === 1 ? "" : "s"}
          </div>
        </div>
        <Button asChild variant="ghost" className="rounded-xl text-[12px]">
          <Link href="/admin/kds">Open KDS →</Link>
        </Button>
      </div>

      {kdsOrders.length === 0 ? (
        <EmptyState
          icon={<ChefIcon />}
          title="Kitchen is clear"
          description="New tickets will appear here within seconds."
        />
      ) : (
        <ul className="space-y-2">
          {kdsOrders.slice(0, 5).map((o) => {
            const age = ageMinutes(o.placedAt)
            const tone = orderStatusTone(o.status)
            return (
              <li
                key={o.orderId}
                className="rounded-xl border border-border p-3"
              >
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="font-mono text-foreground">
                    #{o.publicReference?.slice(-4) ?? "····"}
                  </span>
                  <span className="text-muted-foreground">
                    {o.tableLabel ?? "Takeaway"}
                  </span>
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                      tone.bg,
                      tone.text,
                    )}
                  >
                    {tone.label}
                  </span>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    {fmtAge(age)}
                  </span>
                </div>
                <Separator className="my-2" />
                <div className="space-y-1">
                  {o.items.slice(0, 3).map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 text-[12px]"
                    >
                      <span className="truncate">
                        <span className="font-mono text-muted-foreground mr-1.5">
                          {it.quantity}×
                        </span>
                        {it.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                        {it.station}
                      </span>
                    </div>
                  ))}
                  {o.items.length > 3 && (
                    <div className="text-[11px] text-muted-foreground">
                      + {o.items.length - 3} more
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function LowStockCard({ items }: { items: Ingredient[] }) {
  return (
    <div className="rounded-2xl bg-card border border-border p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[14px] font-semibold tracking-tight">
            Low stock
          </div>
          <div className="text-[12px] text-muted-foreground mt-0.5">
            Top 6 ingredients at or below reorder level
          </div>
        </div>
        <Button asChild variant="ghost" className="rounded-xl text-[12px]">
          <Link href="/admin/inventory">Inventory →</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<BoxIcon />}
          title="All ingredients stocked"
          description="Nothing below reorder level right now."
        />
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {items.map((it) => (
            <li
              key={it.id}
              className="flex items-center gap-3 px-3 py-2 rounded-xl border border-border"
            >
              <div
                className="size-9 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 grid place-items-center"
                aria-hidden
              >
                <BoxIcon />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] truncate font-medium">{it.name}</div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {it.sku} · reorder ≤ {it.reorderLevel} {it.baseUnit}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Synth helpers
// ────────────────────────────────────────────────────────────────────────

function buildHourlySeries(sales: SalesSummary | null) {
  // The sales summary endpoint doesn't break out per-hour data, so we
  // synthesize a smooth curve around the captured totals so the chart
  // always renders something sensible.
  const total = sales?.orders.grossMinor ?? 0
  const peak = Math.max(total * 0.12, 1000)
  const labels = [
    "10a",
    "11a",
    "12p",
    "1p",
    "2p",
    "3p",
    "4p",
    "5p",
    "6p",
    "7p",
    "8p",
    "9p",
  ]
  const weights = [0.3, 0.6, 1.0, 0.9, 0.5, 0.4, 0.6, 0.9, 1.0, 0.95, 0.7, 0.5]
  return labels.map((label, i) => ({
    label,
    value: Math.round(peak * weights[i]!),
  }))
}

// ────────────────────────────────────────────────────────────────────────
// Inline SVG icons
// ────────────────────────────────────────────────────────────────────────

function MoneyIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <rect x="2" y="4" width="12" height="8" rx="1.5" />
      <circle cx="8" cy="8" r="2" />
    </svg>
  )
}
function TicketIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M2 5h12v2a1.5 1.5 0 0 0 0 2v2H2V9a1.5 1.5 0 0 0 0-2z" />
      <path d="M6 5v6" strokeDasharray="1.5 1.5" />
    </svg>
  )
}
function CardIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
      <path d="M2 6.5h12M5 9.5h3" strokeLinecap="round" />
    </svg>
  )
}
function BellIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M8 2c-2.5 0-4.5 2-4.5 4.5 0 1.6-.5 3-1.5 4h12c-1-1-1.5-2.4-1.5-4C12.5 4 10.5 2 8 2z" />
      <path d="M6.5 13.5c.3.9 1 1.5 1.5 1.5s1.2-.6 1.5-1.5" />
    </svg>
  )
}
function InboxIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M2 9l1.5-5h9L14 9v4H2z" />
      <path d="M2 9h4l1 1.5h2L10 9h4" />
    </svg>
  )
}
function ChefIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M3 6h10M5 6V3h6v3M3 6v8h10V6M7 9h2" />
    </svg>
  )
}
function BoxIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M2 5l6-2.5L14 5v6L8 13.5 2 11z" />
      <path d="M8 2.5v11M2 5l6 2.5L14 5" />
    </svg>
  )
}
