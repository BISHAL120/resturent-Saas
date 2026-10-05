"use client"

import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { useServiceRequests } from "@/components/dashboard/queries/service-requests"
import { tableIdForLabel } from "@/lib/mock-data/waiter"

import { RequestRow } from "./request-row"
import { ChipButton } from "./ui"

const RANK: Record<string, number> = {
  new: 0,
  acknowledged: 1,
  in_progress: 2,
  completed: 3,
  cancelled: 4,
}

/** Guest calls queue — open items first, oldest within a status (FIFO). */
export function RequestsBoard() {
  const query = useServiceRequests({ limit: 100 })
  const [filter, setFilter] = React.useState<"open" | "all">("open")

  const sorted = React.useMemo(
    () =>
      [...(query.data?.items ?? [])].sort(
        (a, b) =>
          (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
          a.createdAt.localeCompare(b.createdAt),
      ),
    [query.data],
  )

  const openCount = sorted.filter(
    (r) => r.status !== "completed" && r.status !== "cancelled",
  ).length
  const rows =
    filter === "open"
      ? sorted.filter(
          (r) => r.status !== "completed" && r.status !== "cancelled",
        )
      : sorted

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
          Guest calls
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--waiter-muted)]">
          Water, cutlery, bill and help requests.
        </p>
      </header>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        <ChipButton
          active={filter === "open"}
          onClick={() => setFilter("open")}
        >
          Open
          <span className="tabular-nums opacity-70">{openCount}</span>
        </ChipButton>
        <ChipButton active={filter === "all"} onClick={() => setFilter("all")}>
          All
          <span className="tabular-nums opacity-70">{sorted.length}</span>
        </ChipButton>
      </div>

      {query.isLoading && sorted.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-[var(--waiter-divider)] bg-card"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={filter === "open" ? "No open calls" : "No calls yet"}
          description={
            filter === "open"
              ? "Every guest is taken care of."
              : "When guests tap for service, calls land here."
          }
        />
      ) : (
        <div className="space-y-2 pb-2">
          {rows.map((request) => {
            const tableId = tableIdForLabel(request.tableLabel)
            return (
              <RequestRow
                key={request.id}
                request={request}
                tableHref={tableId ? `/waiter/table/${tableId}` : null}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
