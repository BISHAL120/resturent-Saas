"use client"

/**
 * Manager floor — live tables and sessions from the manager API.
 */
import * as React from "react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useNow } from "@/lib/use-now"

import { floorSummary, minutesSince } from "../live-format"
import { useClearTable, useManagerFloor, type ManagerTable } from "../queries/live"

const STATUS_STYLES: Record<string, string> = {
  free: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  occupied: "border-primary/30 bg-primary/10 text-primary",
  reserved: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  cleaning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
}

export function FloorLive() {
  const query = useManagerFloor()
  const clear = useClearTable()
  const now = useNow(30_000)
  const [clearFor, setClearFor] = React.useState<ManagerTable | null>(null)

  const tables = query.data ?? []
  const summary = floorSummary(tables)

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Floor" subtitle="Live tables and open sessions." />
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load the floor."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Floor"
        subtitle="Live tables and open sessions. Refreshes every 10 seconds."
        actions={
          <Badge variant="outline" className="rounded-lg text-xs">
            {summary.occupied}/{summary.total} occupied
          </Badge>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Occupied" value={summary.occupied} />
        <Stat label="Free" value={summary.free} />
        <Stat label="Cleaning" value={summary.cleaning} />
        <Stat
          label="Oldest session"
          value={summary.oldestSessionMinutes === null ? "—" : summary.oldestSessionMinutes + "m"}
        />
      </div>

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          title="No tables yet"
          description="Add tables from Admin → Tables; they appear here for service."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <article
              key={table.id}
              className="rounded-2xl border border-border bg-card p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{table.label}</h2>
                  <p className="text-xs text-muted-foreground">
                    {table.zone} · {table.seats} seats
                  </p>
                </div>
                <span
                  className={
                    "rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize " +
                    (STATUS_STYLES[table.status] ?? "border-border bg-muted")
                  }
                >
                  {table.status}
                </span>
              </div>

              {table.session ? (
                <div className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {table.session.guestCount} guest{table.session.guestCount === 1 ? "" : "s"}
                  </span>{" "}
                  · seated{" "}
                  {now === null
                    ? "—"
                    : minutesSince(table.session.openedAt, now) + "m"}{" "}
                  ago
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No open session.</p>
              )}

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg"
                  disabled={!table.session || clear.isPending}
                  onClick={() => setClearFor(table)}
                >
                  Clear table
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {clear.isError && (
        <p className="mt-3 text-xs text-destructive">
          {clear.error instanceof Error ? clear.error.message : "Could not clear the table."}
        </p>
      )}

      <ConfirmDialog
        open={clearFor !== null}
        onOpenChange={(open) => {
          if (!open) setClearFor(null)
        }}
        title="Clear this table?"
        description={
          clearFor
            ? "Closes the open session for " + clearFor.label + " and marks it free."
            : undefined
        }
        confirmLabel="Clear table"
        loading={clear.isPending}
        onConfirm={() => {
          if (!clearFor) return
          clear.mutate(clearFor.id, { onSuccess: () => setClearFor(null) })
        }}
      />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
