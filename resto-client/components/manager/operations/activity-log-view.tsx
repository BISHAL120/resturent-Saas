"use client"

/**
 * Activity log (plan §5.12 child) — searchable audit view of manager and
 * operational actions: availability, overrides, transfers, assignments and
 * service exceptions, with actor/reason/detail.
 */
import * as React from "react"

import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import type { ManagerEvent } from "@/lib/manager/events"
import { formatDateTime } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import { useManagerEvents } from "../queries/manager"

const ENTITY_FILTERS = [
  { id: "all", label: "All entities" },
  { id: "order", label: "Orders" },
  { id: "menu_item", label: "Menu" },
  { id: "table", label: "Tables" },
  { id: "service_request", label: "Guest calls" },
  { id: "operations", label: "Operations" },
]

export function ActivityLogView() {
  const [entity, setEntity] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const events = useManagerEvents(
    entity === "all" ? undefined : { entityType: entity }
  )

  const filtered = React.useMemo(() => {
    const rows = events.data ?? []
    if (!search.trim()) return rows
    const query = search.trim().toLowerCase()
    return rows.filter((event) =>
      `${event.action} ${event.reference} ${event.actor} ${event.reason ?? ""}`
        .toLowerCase()
        .includes(query)
    )
  }, [events.data, search])

  const columns: DataTableColumn<ManagerEvent>[] = [
    {
      id: "at",
      header: "Time",
      cell: (event) => (
        <span className="text-muted-foreground">
          {formatDateTime(event.at)}
        </span>
      ),
      sortValue: (event) => new Date(event.at).getTime(),
    },
    {
      id: "action",
      header: "Action",
      cell: (event) => <span className="font-medium">{event.action}</span>,
      sortValue: (event) => event.action,
    },
    {
      id: "entity",
      header: "Entity",
      cell: (event) => (
        <span className="text-muted-foreground capitalize">
          {event.entityType.replace("_", " ")}
        </span>
      ),
      sortValue: (event) => event.entityType,
    },
    {
      id: "reference",
      header: "Reference",
      cell: (event) => event.reference,
      sortValue: (event) => event.reference,
    },
    {
      id: "actor",
      header: "Actor",
      cell: (event) => event.actor,
      sortValue: (event) => event.actor,
    },
    {
      id: "reason",
      header: "Reason",
      cell: (event) => event.reason ?? "—",
      disableSort: true,
    },
    {
      id: "detail",
      header: "Detail",
      cell: (event) => event.detail ?? "—",
      disableSort: true,
    },
  ]

  return (
    <div className="space-y-4 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        {ENTITY_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={entity === filter.id}
            onClick={() => setEntity(filter.id)}
            className={cn(
              "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
              entity === filter.id
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {filter.label}
          </button>
        ))}
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search action, reference, actor…"
          className="ml-auto h-9 w-full max-w-[280px] rounded-xl border border-border bg-card px-3 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowId={(event) => event.id}
        loading={events.isLoading}
        defaultSort={{ id: "at", dir: "desc" }}
        emptyState={
          <EmptyState
            title="No events yet"
            description="Manager actions (availability, overrides, transfers, calls) will appear here."
          />
        }
      />

      <p className="text-[11px] text-muted-foreground">
        Append-only in-session log. Server-side audit persistence (actor,
        source, before/after, correlation) is a platform prerequisite before
        production.
      </p>
    </div>
  )
}
