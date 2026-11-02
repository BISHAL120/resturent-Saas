"use client"

/**
 * Payments & balances (plan §5.6 landing) — operational settlement only.
 *
 * Phase 1 shows collections, method mix and outstanding balances; refund and
 * void requests, cash drawers and closeouts arrive with the payments phase.
 * Costs/profit are never shown here (owner-side, per the plan).
 */
import {
  Banknote,
  CircleDollarSign,
  Receipt,
  TriangleAlert,
} from "lucide-react"
import { useRouter } from "next/navigation"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import { KpiCard, KpiSkeleton } from "@/components/dashboard/kpi-card"
import { PaymentStatusPill } from "@/components/dashboard/status-pills"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { methodLabel, type OutstandingOrder } from "@/lib/manager/payments"
import { usd } from "@/lib/manager/format"

import { useManagerPayments } from "../queries/manager"

export function PaymentsView() {
  const router = useRouter()
  const { overview, balances, isLoading, error } = useManagerPayments()

  const columns: DataTableColumn<OutstandingOrder>[] = [
    {
      id: "reference",
      header: "Order",
      cell: (row) => <span className="font-medium">{row.publicReference}</span>,
      sortValue: (row) => row.publicReference,
    },
    {
      id: "table",
      header: "Table",
      cell: (row) => row.tableLabel ?? "Counter",
      sortValue: (row) => row.tableLabel ?? "",
    },
    {
      id: "status",
      header: "Order status",
      cell: (row) => (
        <span className="text-muted-foreground capitalize">
          {row.status.replace("_", " ")}
        </span>
      ),
      sortValue: (row) => row.status,
    },
    {
      id: "payment",
      header: "Payment",
      cell: (row) => <PaymentStatusPill status={row.paymentStatus} />,
      sortValue: (row) => row.paymentStatus,
    },
    {
      id: "paid",
      header: "Paid",
      align: "right",
      cell: (row) => usd(row.paidMinor),
      sortValue: (row) => row.paidMinor,
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      cell: (row) => (
        <span className="font-semibold text-amber-700 tabular-nums dark:text-amber-300">
          {usd(row.balanceMinor)}
        </span>
      ),
      sortValue: (row) => row.balanceMinor,
    },
    {
      id: "age",
      header: "Age",
      align: "right",
      cell: (row) => (
        <AgeTimer iso={row.placedAt} warnAtMin={45} dangerAtMin={90} />
      ),
      sortValue: (row) => new Date(row.placedAt).getTime(),
    },
  ]

  return (
    <div className="space-y-5 pt-1">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[13px] text-destructive"
        >
          Payments failed to load: {error.message}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {isLoading || !overview ? (
          Array.from({ length: 4 }).map((_, index) => (
            <KpiSkeleton key={index} />
          ))
        ) : (
          <>
            <KpiCard
              label="Collected (24h)"
              value={usd(overview.capturedMinor)}
              tone="mint"
              icon={<CircleDollarSign className="size-4" aria-hidden />}
              hint="Confirmed receipts"
            />
            <KpiCard
              label="Refunds (24h)"
              value={usd(overview.refundsMinor)}
              tone="sage"
              icon={<Receipt className="size-4" aria-hidden />}
              hint="Refund requests land next phase"
            />
            <KpiCard
              label="Outstanding"
              value={usd(overview.outstandingMinor)}
              tone={overview.outstandingMinor > 0 ? "amber" : "sage"}
              icon={<Banknote className="size-4" aria-hidden />}
              hint={`${overview.outstandingCount} open balances`}
            />
            <KpiCard
              label="Payment mismatches"
              value={0}
              tone="sage"
              icon={<TriangleAlert className="size-4" aria-hidden />}
              hint="Provider reconciliation is a later phase"
            />
          </>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.6fr]">
        <EleraCard className="p-5">
          <h2 className="text-[14px] font-semibold tracking-tight">
            Method mix (24h)
          </h2>
          {!overview ? (
            <div className="mt-3 space-y-2" aria-hidden>
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-8 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {overview.methods.map((method) => {
                const share =
                  overview.capturedMinor > 0
                    ? Math.round(
                        (method.totalMinor / overview.capturedMinor) * 100
                      )
                    : 0
                return (
                  <li key={method.method}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span>{methodLabel(method.method)}</span>
                      <span className="tabular-nums">
                        {usd(method.totalMinor)}{" "}
                        <span className="text-muted-foreground">
                          · {method.count}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
            Confirmed collections only. Pending/failed attempts and provider
            reconciliation arrive with the payments phase.
          </p>
        </EleraCard>

        <EleraCard className="p-5">
          <h2 className="text-[14px] font-semibold tracking-tight">
            Outstanding balances
          </h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Unpaid or partially paid orders still on the floor
          </p>
          <div className="mt-3">
            <DataTable
              columns={columns}
              rows={balances}
              getRowId={(row) => row.id}
              onRowClick={(row) => router.push(`/manager/orders/${row.id}`)}
              loading={isLoading}
              defaultSort={{ id: "balance", dir: "desc" }}
              emptyState={
                <EmptyState
                  title="No open balances"
                  description="Every order on the floor is settled."
                />
              }
            />
          </div>
        </EleraCard>
      </div>
    </div>
  )
}
