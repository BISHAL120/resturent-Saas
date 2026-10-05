/**
 * Offers — list + active toggle + quick redeem action.
 */
"use client"

import * as React from "react"

import { toast } from "sonner"

import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import {
  useOffers,
  useRedeemOffer,
  useToggleOfferStatus,
  type Offer,
} from "@/components/dashboard/queries/offers"

function formatMoney(minor: number) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(0)}`
  }
}

function formatValue(o: Offer): string {
  if (o.value === null) return "—"
  if (o.valueType === "percentage") return `${o.value}%`
  return formatMoney(o.value)
}

export function OffersClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  const offers = useOffers(branchId ? { branchId } : {})
  const toggle = useToggleOfferStatus()
  const redeem = useRedeemOffer()

  const rows = offers.data ?? []

  const columns = React.useMemo<Array<DataTableColumn<Offer>>>(
    () => [
      {
        id: "name",
        header: "Offer",
        cell: (r) => (
          <div>
            <div className="font-medium">{r.name}</div>
            {r.code && (
              <div className="text-[11px] text-muted-foreground font-mono">
                {r.code}
              </div>
            )}
          </div>
        ),
        sortValue: (r) => r.name.toLowerCase(),
      },
      {
        id: "type",
        header: "Type",
        cell: (r) => <span className="capitalize text-[12px]">{r.type}</span>,
      },
      {
        id: "value",
        header: "Value",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums font-medium">{formatValue(r)}</span>
        ),
        sortValue: (r) => r.value ?? 0,
      },
      {
        id: "min",
        header: "Min spend",
        align: "right",
        cell: (r) =>
          r.minSpend ? (
            <span className="tabular-nums text-[12px] text-muted-foreground">
              {formatMoney(r.minSpend)}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "window",
        header: "Window",
        cell: (r) =>
          r.startsAt || r.endsAt ? (
            <span className="text-[11px] text-muted-foreground">
              {r.startsAt?.slice(0, 10) ?? "—"} → {r.endsAt?.slice(0, 10) ?? "—"}
            </span>
          ) : (
            <span className="text-muted-foreground">always</span>
          ),
      },
      {
        id: "redemptions",
        header: "Redeemed",
        align: "right",
        cell: (r) => (
          <span className="tabular-nums text-[12px]">
            {r._count?.redemptions ?? 0}
            {r.maxRedemptions !== null && (
              <span className="text-muted-foreground">
                {" "}
                / {r.maxRedemptions}
              </span>
            )}
          </span>
        ),
        sortValue: (r) => r._count?.redemptions ?? 0,
      },
      {
        id: "status",
        header: "Status",
        cell: (r) => (
          <span
            className={
              "text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize " +
              (r.status === "active"
                ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                : r.status === "paused"
                ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200"
                : r.status === "expired"
                ? "bg-rose-100 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200"
                : "bg-muted text-muted-foreground")
            }
          >
            {r.status}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (r) => (
          <div className="inline-flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="rounded-xl"
              disabled={toggle.isPending || r.status === "expired"}
              onClick={(e) => {
                e.stopPropagation()
                const next: Offer["status"] =
                  r.status === "active" ? "paused" : "active"
                toggle.mutate(
                  { offerId: r.id, status: next },
                  {
                    onSuccess: () =>
                      toast.success(
                        next === "active" ? "Offer activated" : "Offer paused",
                      ),
                    onError: (e) =>
                      toast.error((e as Error).message),
                  },
                )
              }}
            >
              {r.status === "active" ? "Pause" : "Activate"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={
                redeem.isPending || r.status !== "active"
              }
              onClick={(e) => {
                e.stopPropagation()
                redeem.mutate(
                  {
                    offerId: r.id,
                    discountAmount:
                      r.valueType === "percentage"
                        ? Math.round((r.value ?? 0) * 100) // dummy amount — UI demo
                        : r.value ?? 0,
                  },
                  {
                    onSuccess: () =>
                      toast.success(`Redeemed: ${r.name}`),
                    onError: (e) =>
                      toast.error((e as Error).message),
                  },
                )
              }}
            >
              Redeem
            </Button>
          </div>
        ),
      },
    ],
    [toggle, redeem],
  )

  if (branchLoading) {
    return <div className="text-[13px] text-muted-foreground">Loading…</div>
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Offers"
        subtitle="Combos · discounts · promotions."
        actions={
          <Button className="rounded-xl" disabled>
            + New offer
          </Button>
        }
      />

      {offers.isLoading && rows.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-12 rounded-2xl bg-muted animate-pulse"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No offers configured"
          description="Create an offer from the admin tools to start tracking redemptions."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(r) => r.id}
          defaultSort={{ id: "redemptions", dir: "desc" }}
        />
      )}
    </div>
  )
}
