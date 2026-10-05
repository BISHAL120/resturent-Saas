"use client"

import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"

import { FloorSection } from "./floor-section"
import { ShiftStrip } from "./shift-strip"
import { ChipButton } from "./ui"
import { useFloorOverview, type FloorTable } from "./queries/floor"

type Filter = "all" | "available" | "seated" | "bill" | "requests"

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "available", label: "Available" },
  { id: "seated", label: "Seated" },
  { id: "bill", label: "Bill" },
  { id: "requests", label: "Calls" },
]

function matches(table: FloorTable, filter: Filter): boolean {
  switch (filter) {
    case "available":
      return table.state === "available"
    case "seated":
      return table.state === "seated"
    case "bill":
      return table.state === "bill"
    case "requests":
      return table.openRequests > 0
    default:
      return true
  }
}

/**
 * Floor — Swiggy home grammar: heavy title, floor rail, filter chips,
 * live table cards.
 */
export function FloorBoard() {
  const { sections, isLoading, hasData, error } = useFloorOverview()
  const [floorFilter, setFloorFilter] = React.useState<string | null>(null)
  const [filter, setFilter] = React.useState<Filter>("all")

  const allTables = React.useMemo(
    () => sections.flatMap((s) => s.tables),
    [sections],
  )

  const seated = allTables.filter(
    (t) => t.state === "seated" || t.state === "bill",
  ).length
  const waiting = allTables.filter(
    (t) =>
      t.guests != null && (t.orderStatus == null || t.orderStatus === "draft"),
  ).length
  const ready = allTables.reduce((sum, t) => sum + t.readyCount, 0)
  const requests = allTables.reduce((sum, t) => sum + t.openRequests, 0)

  const filteredSections = React.useMemo(
    () =>
      sections
        .filter((s) => floorFilter === null || s.floor === floorFilter)
        .map((s) => ({
          ...s,
          tables: s.tables.filter((t) => matches(t, filter)),
        }))
        .filter((s) => s.tables.length > 0),
    [sections, floorFilter, filter],
  )

  if (isLoading && !hasData) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-32 animate-pulse rounded-lg bg-muted" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-[126px] animate-pulse rounded-2xl border border-[var(--waiter-divider)] bg-card"
            />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <EmptyState
        title="Couldn't load the floor"
        description={error.message}
      />
    )
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
          Floor
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--waiter-muted)]">
          {allTables.length} tables · {seated} seated
        </p>
      </header>

      <ShiftStrip
        seated={seated}
        waiting={waiting}
        ready={ready}
        requests={requests}
      />

      {/* Floor rail — the first step of the ordering flow */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        <ChipButton
          active={floorFilter === null}
          onClick={() => setFloorFilter(null)}
        >
          All floors
        </ChipButton>
        {sections.map((s) => (
          <ChipButton
            key={s.floor}
            active={floorFilter === s.floor}
            onClick={() => setFloorFilter(s.floor)}
          >
            {s.floor}
            <span className="tabular-nums opacity-70">{s.tables.length}</span>
          </ChipButton>
        ))}
      </div>

      {/* Status filters */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {FILTERS.map((f) => {
          const count =
            f.id === "all"
              ? allTables.length
              : allTables.filter((t) => matches(t, f.id)).length
          return (
            <ChipButton
              key={f.id}
              active={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span className="tabular-nums opacity-70">{count}</span>
            </ChipButton>
          )
        })}
      </div>

      {filteredSections.length === 0 ? (
        <EmptyState
          title="Nothing matches this filter"
          description="Try another floor or filter to see tables."
        />
      ) : (
        <div className="space-y-7 pb-2">
          {filteredSections.map((section, i) => (
            <FloorSection
              key={section.floor}
              section={section}
              startIndex={i * 3}
            />
          ))}
        </div>
      )}
    </div>
  )
}
