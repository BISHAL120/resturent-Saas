"use client"

/**
 * Waiter floor — live tables and sessions from the waiter API.
 */
import Link from "next/link"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useNow } from "@/lib/use-now"

import { minutesSince } from "@/lib/time"
import { useWaiterFloor } from "./queries/live"

export function WaiterFloorLive() {
  const query = useWaiterFloor()
  const now = useNow(30_000)
  const tables = query.data ?? []

  const occupied = tables.filter((table) => table.status === "occupied").length
  const openSessions = tables.filter((table) => table.session).length

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Floor" subtitle="Your tables and guests." />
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
        subtitle="Tap a table to seat guests or take an order."
        actions={
          <Badge variant="outline" className="rounded-lg text-xs">
            {openSessions} open · {occupied} occupied
          </Badge>
        }
      />

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          title="No tables configured"
          description="An admin can add tables from Admin → Tables."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((table) => (
            <Link
              key={table.id}
              href={"/waiter/table/" + table.id}
              className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40 hover:bg-muted/20 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{table.label}</h2>
                  <p className="text-xs text-muted-foreground">
                    {table.zone} · {table.seats} seats
                  </p>
                </div>
                <Badge
                  variant={table.status === "occupied" ? "default" : "secondary"}
                  className="text-[10px] capitalize"
                >
                  {table.status}
                </Badge>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                {table.session ? (
                  <>
                    <span className="font-medium text-foreground">
                      {table.session.guestCount} guest
                      {table.session.guestCount === 1 ? "" : "s"}
                    </span>{" "}
                    · {now === null ? "—" : minutesSince(table.session.openedAt, now) + "m"}
                  </>
                ) : (
                  "No open session"
                )}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}