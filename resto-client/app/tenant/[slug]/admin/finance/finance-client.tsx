"use client"

/**
 * Finance client — 4 tabs:
 *   1. Sales summary — KPI strip + method breakdown
 *   2. Cash drawers — table of recent shifts
 *   3. Expenses     — pending / approved / rejected
 *   4. Refunds      — chronological list
 */
import * as React from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChartCard } from "@/components/dashboard/chart-card"
import { KpiCard } from "@/components/dashboard/kpi-card"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import {
  useCashDrawers,
  useExpenses,
  useRefunds,
  useSalesSummary,
  type CashDrawer,
  type Expense,
  type Refund,
} from "@/components/dashboard/queries/finance"

function formatMoney(minor: number, currency = "USD"): string {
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

export function FinanceClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  if (branchLoading) return <div className="text-[13px] text-muted-foreground">Loading…</div>
  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Finance is tracked per branch. Create one from Settings."
      />
    )
  }
  return (
    <Tabs defaultValue="sales" className="space-y-4">
      <TabsList className="rounded-xl">
        <TabsTrigger value="sales" className="rounded-lg">
          Sales summary
        </TabsTrigger>
        <TabsTrigger value="cash" className="rounded-lg">
          Cash drawers
        </TabsTrigger>
        <TabsTrigger value="expenses" className="rounded-lg">
          Expenses
        </TabsTrigger>
        <TabsTrigger value="refunds" className="rounded-lg">
          Refunds
        </TabsTrigger>
      </TabsList>

      <TabsContent value="sales">
        <SalesTab branchId={branchId} />
      </TabsContent>
      <TabsContent value="cash">
        <CashTab branchId={branchId} />
      </TabsContent>
      <TabsContent value="expenses">
        <ExpensesTab branchId={branchId} />
      </TabsContent>
      <TabsContent value="refunds">
        <RefundsTab branchId={branchId} />
      </TabsContent>
    </Tabs>
  )
}

function SalesTab({ branchId }: { branchId: string }) {
  const sales = useSalesSummary({ branchId })
  const data = sales.data
  const currency = "USD"

  const cash = data?.payments.methods?.cash?.totalMinor ?? 0
  const card = (data?.payments.methods?.card_online?.totalMinor ?? 0) +
    (data?.payments.methods?.card_manual?.totalMinor ?? 0)
  const wallet = data?.payments.methods?.wallet?.totalMinor ?? 0
  const total = cash + card + wallet

  const chartData = [
    { label: "Cash", value: cash },
    { label: "Card", value: card },
    { label: "Wallet", value: wallet },
  ].filter((d) => d.value > 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Net sales (today)"
          value={data ? formatMoney(data.orders.netMinor, currency) : "—"}
          delta={data ? `${data.orders.count} orders` : undefined}
          tone="mint"
        />
        <KpiCard
          label="Avg ticket"
          value={data ? formatMoney(data.orders.avgMinor, currency) : "—"}
          delta={data ? `${data.refunds.count} refunds` : undefined}
          tone="sky"
        />
        <KpiCard
          label="Captured"
          value={data ? formatMoney(data.payments.capturedMinor, currency) : "—"}
          delta={data ? `${data.payments.count} txns` : undefined}
          tone="sage"
        />
        <KpiCard
          label="Tax + service"
          value={
            data
              ? formatMoney(
                  data.taxMinor + data.serviceChargeMinor,
                  currency,
                )
              : "—"
          }
          delta={
            data
              ? `Tips ${formatMoney(data.tipMinor, currency)}`
              : undefined
          }
          tone="amber"
        />
      </div>

      {chartData.length > 0 ? (
        <ChartCard
          title="Payment methods"
          subtitle={`Today · ${formatMoney(total, currency)} captured`}
          data={chartData}
          kind="bar"
          height={220}
        />
      ) : (
        <EmptyState
          title="No captured payments yet"
          description="Once orders close, the breakdown will populate."
        />
      )}
    </div>
  )
}

function CashTab({ branchId }: { branchId: string }) {
  const drawers = useCashDrawers({ branchId })
  const rows = drawers.data ?? []

  const columns = React.useMemo<Array<DataTableColumn<CashDrawer>>>(
    () => [
      {
        id: "opened",
        header: "Opened",
        cell: (r) => (
          <span className="text-[12px]">
            {new Date(r.openedAt).toLocaleString()}
          </span>
        ),
        sortValue: (r) => r.openedAt,
      },
      {
        id: "closed",
        header: "Closed",
        cell: (r) =>
          r.closedAt ? (
            <span className="text-[12px]">
              {new Date(r.closedAt).toLocaleString()}
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-300 text-[12px]">
              Open
            </span>
          ),
        sortValue: (r) => r.closedAt ?? "9999",
      },
      {
        id: "float",
        header: "Opening float",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {formatMoney(r.openingFloat)}
          </span>
        ),
        sortValue: (r) => r.openingFloat,
      },
      {
        id: "variance",
        header: "Variance",
        align: "right",
        cell: (r) => {
          if (r.variance == null) return <span className="text-muted-foreground">—</span>
          const cls = r.variance === 0
            ? "text-emerald-700 dark:text-emerald-300"
            : Math.abs(r.variance) > 100
              ? "text-rose-600 dark:text-rose-400"
              : "text-amber-700 dark:text-amber-300"
          return (
            <span className={`tabular-nums text-[12px] ${cls}`}>
              {r.variance >= 0 ? "+" : ""}
              {formatMoney(r.variance)}
            </span>
          )
        },
        sortValue: (r) => r.variance ?? 0,
      },
    ],
    [],
  )

  return (
    <DataTable
      columns={columns}
      rows={rows}
      loading={drawers.isLoading}
      getRowId={(r) => r.id}
      defaultSort={{ id: "opened", dir: "desc" }}
      emptyState={
        <EmptyState
          title="No cash drawers yet"
          description="Open a drawer from POS to start tracking shifts."
        />
      }
    />
  )
}

function ExpensesTab({ branchId }: { branchId: string }) {
  const expenses = useExpenses({ branchId })
  const rows = expenses.data?.items ?? []
  const pending = rows.filter((e) => e.status === "pending").length

  const columns = React.useMemo<Array<DataTableColumn<Expense>>>(
    () => [
      {
        id: "date",
        header: "Date",
        cell: (r) => (
          <span className="text-[12px]">
            {new Date(r.occurredAt).toLocaleDateString()}
          </span>
        ),
        sortValue: (r) => r.occurredAt,
      },
      {
        id: "desc",
        header: "Description",
        cell: (r) => (
          <div>
            <div className="font-medium text-[13px]">{r.description}</div>
            <div className="text-[11px] text-muted-foreground">
              {r.category}
              {r.vendor ? ` · ${r.vendor}` : ""}
            </div>
          </div>
        ),
        sortValue: (r) => r.description,
      },
      {
        id: "amount",
        header: "Amount",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {formatMoney(r.amount, r.currency)}
          </span>
        ),
        sortValue: (r) => r.amount,
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span
            className={`text-[12px] capitalize ${
              r.status === "approved"
                ? "text-emerald-700 dark:text-emerald-300"
                : r.status === "rejected"
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
            }`}
          >
            {r.status}
          </span>
        ),
        sortValue: (r) => r.status,
      },
    ],
    [],
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[12px] text-muted-foreground">
          {rows.length} expense{rows.length === 1 ? "" : "s"}
          {pending > 0 && ` · ${pending} pending approval`}
        </div>
        <Button className="rounded-xl" disabled>
          + New expense
        </Button>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        loading={expenses.isLoading}
        getRowId={(r) => r.id}
        defaultSort={{ id: "date", dir: "desc" }}
        emptyState={
          <EmptyState
            title="No expenses"
            description="Log expenses to track spending and approvals."
          />
        }
      />
    </div>
  )
}

function RefundsTab({ branchId }: { branchId: string }) {
  const refunds = useRefunds({ branchId })
  const rows = refunds.data?.items ?? []

  const columns = React.useMemo<Array<DataTableColumn<Refund>>>(
    () => [
      {
        id: "created",
        header: "Created",
        cell: (r) => (
          <span className="text-[12px]">
            {new Date(r.createdAt).toLocaleString()}
          </span>
        ),
        sortValue: (r) => r.createdAt,
      },
      {
        id: "amount",
        header: "Amount",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">{formatMoney(r.amount)}</span>
        ),
        sortValue: (r) => r.amount,
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span className="capitalize text-[12px]">{r.status}</span>
        ),
        sortValue: (r) => r.status,
      },
      {
        id: "reason",
        header: "Reason",
        cell: (r) => <span className="text-[12px]">{r.reason}</span>,
      },
    ],
    [],
  )

  return (
    <DataTable
      columns={columns}
      rows={rows}
      loading={refunds.isLoading}
      getRowId={(r) => r.id}
      defaultSort={{ id: "created", dir: "desc" }}
      emptyState={
        <EmptyState
          title="No refunds"
          description="Refunded payments will appear here."
        />
      }
    />
  )
}
