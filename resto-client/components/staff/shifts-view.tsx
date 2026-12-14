"use client"

/**
 * A staff member's own upcoming shifts (waiter/kitchen panels).
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { useMyShifts, type MyShift } from "./queries/shifts"

function localDay(value: string): string {
  const date = new Date(value)
  const pad = (part: number) => String(part).padStart(2, "0")
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate())
  )
}

function formatDay(key: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(key + "T00:00:00"))
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))
}

export function MyShifts() {
  const range = React.useMemo(() => {
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    const to = new Date(from)
    to.setDate(to.getDate() + 14)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [])

  const query = useMyShifts(range)

  const groups = React.useMemo(() => {
    const map = new Map<string, MyShift[]>()
    for (const shift of query.data ?? []) {
      const key = localDay(shift.startsAt)
      const list = map.get(key) ?? []
      list.push(shift)
      map.set(key, list)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [query.data])

  return (
    <div>
      <PageHeader
        title="My shifts"
        subtitle="Your roster for the next 14 days."
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error
              ? query.error.message
              : "Could not load your shifts."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No shifts scheduled"
          description="Your manager will publish shifts here."
        />
      ) : (
        <div className="space-y-5">
          {groups.map(([key, shifts]) => (
            <section key={key}>
              <h2 className="mb-2 text-sm font-semibold">{formatDay(key)}</h2>
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {shifts.map((shift) => (
                  <li
                    key={shift.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {formatTime(shift.startsAt)} – {formatTime(shift.endsAt)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {shift.roleTitle ?? "Shift"}
                        {shift.station ? " · " + shift.station : ""}
                        {shift.notes ? " · " + shift.notes : ""}
                      </p>
                    </div>
                    <Badge
                      variant={shift.status === "scheduled" ? "default" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {shift.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
