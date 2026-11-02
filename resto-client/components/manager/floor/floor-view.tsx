"use client"

/**
 * Live floor (plan §5.4 landing) — zone-based table map with capacity,
 * guests, session age, assignment, outstanding calls and balances.
 * Available / reserved / seated / bill / cleaning / blocked are distinct.
 */
import Link from "next/link"
import { Armchair, BellRing, ChefHat, Users } from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { usd } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import { useManagerFloor, useManagerStaff } from "../queries/manager"

const STATE_STYLE: Record<string, { label: string; cls: string }> = {
  available: {
    label: "Available",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
  },
  reserved: {
    label: "Reserved",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
  },
  seated: {
    label: "Seated",
    cls: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200",
  },
  bill: {
    label: "Bill requested",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  },
  cleaning: {
    label: "Cleaning",
    cls: "bg-muted text-muted-foreground",
  },
  blocked: {
    label: "Blocked",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  },
}

export function FloorView() {
  const { sections, isLoading, error } = useManagerFloor()
  const staff = useManagerStaff()

  const nameFor = (id: string | null) =>
    id
      ? ((staff.data ?? []).find((member) => member.id === id)?.name ?? "—")
      : null

  const allTables = sections.flatMap((section) => section.tables)
  const counts = {
    seated: allTables.filter((table) => table.state === "seated").length,
    bill: allTables.filter((table) => table.state === "bill").length,
    available: allTables.filter((table) => table.state === "available").length,
    attention: allTables.filter((table) =>
      ["blocked", "cleaning"].includes(table.state)
    ).length,
  }

  return (
    <div className="space-y-5 pt-1">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[13px] text-destructive"
        >
          Floor failed to load: {error.message}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <SummaryChip icon={<Users className="size-3.5" aria-hidden />}>
          {counts.seated} seated
        </SummaryChip>
        <SummaryChip icon={<BellRing className="size-3.5" aria-hidden />}>
          {counts.bill} bill requested
        </SummaryChip>
        <SummaryChip icon={<Armchair className="size-3.5" aria-hidden />}>
          {counts.available} available
        </SummaryChip>
        <SummaryChip icon={<ChefHat className="size-3.5" aria-hidden />}>
          {counts.attention} blocked / cleaning
        </SummaryChip>
      </div>

      {isLoading ? (
        <div className="grid gap-4 xl:grid-cols-2" aria-hidden>
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="h-56 animate-pulse rounded-2xl bg-muted"
            />
          ))}
        </div>
      ) : (
        sections.map((section) => (
          <EleraCard key={section.floor} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-semibold tracking-tight">
                {section.floor}
              </h2>
              <span className="text-[12px] text-muted-foreground">
                {section.tables.length} tables
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {section.tables.map((table) => {
                const style = STATE_STYLE[table.state] ?? STATE_STYLE.available
                const assignee = nameFor(table.assigneeId)
                return (
                  <Link
                    key={table.id}
                    href={`/manager/floor/tables/${table.id}`}
                    className="group rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold">
                        {table.label}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-medium",
                          style.cls
                        )}
                      >
                        {style.label}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1 text-[12px] text-muted-foreground">
                      <div className="flex items-center justify-between">
                        <span>Capacity {table.capacity}</span>
                        {table.guests != null && (
                          <span className="tabular-nums">
                            {table.guests} guests
                          </span>
                        )}
                      </div>
                      {table.seatedAt && (
                        <div className="flex items-center justify-between">
                          <span>Seated</span>
                          <AgeTimer
                            iso={table.seatedAt}
                            warnAtMin={90}
                            dangerAtMin={120}
                          />
                        </div>
                      )}
                      {assignee && (
                        <div className="flex items-center justify-between">
                          <span>Server</span>
                          <span>{assignee}</span>
                        </div>
                      )}
                      {table.totalMinor > 0 && (
                        <div className="flex items-center justify-between font-medium text-foreground">
                          <span>Tab</span>
                          <span className="tabular-nums">
                            {usd(table.totalMinor)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {table.openRequests > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">
                          {table.openRequests} call
                          {table.openRequests === 1 ? "" : "s"}
                        </span>
                      )}
                      {table.readyCount > 0 && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                          {table.readyCount} ready
                        </span>
                      )}
                      {table.overrideReason && (
                        <span className="truncate rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                          {table.overrideReason}
                        </span>
                      )}
                    </div>
                  </Link>
                )
              })}
            </div>
          </EleraCard>
        ))
      )}

      <p className="text-[11px] text-muted-foreground">
        Service actions (seat, order, serve, pay) stay in the waiter workspace —
        open a table to jump there. Manager changes here are logged in the
        activity log.
      </p>
    </div>
  )
}

function SummaryChip({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-muted-foreground">
      {icon}
      {children}
    </span>
  )
}
