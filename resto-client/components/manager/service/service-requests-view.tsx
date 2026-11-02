"use client"

/**
 * Guest calls (plan §5.5 landing) — assign, acknowledge, complete and
 * escalate guest requests; overdue and unassigned calls are highlighted.
 * The exception queue (order/kitchen exceptions) is a later phase.
 */
import * as React from "react"

import {
  BellRing,
  CircleAlert,
  CircleCheck,
  Timer,
  UserPlus,
} from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import { KpiCard, KpiSkeleton } from "@/components/dashboard/kpi-card"
import {
  useServiceRequests,
  type ServiceRequest,
} from "@/components/dashboard/queries/service-requests"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CALL_TARGET_MINUTES } from "@/lib/manager/attention"
import { cn } from "@/lib/utils"

import { useManagerRequestActions, useManagerStaff } from "../queries/manager"
import { ReasonDialog } from "../orders/reason-dialog"

const STATUS_FILTERS = [
  { id: "open", label: "Open" },
  { id: "new", label: "New" },
  { id: "acknowledged", label: "Acknowledged" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
]

function ageMinutes(iso: string): number {
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  )
}

export function ServiceRequestsView() {
  const [statusFilter, setStatusFilter] = React.useState("open")
  const [completeFor, setCompleteFor] = React.useState<ServiceRequest | null>(
    null
  )
  const query = useServiceRequests({ status: "all" })
  const actions = useManagerRequestActions()
  const staff = useManagerStaff()

  const all = query.data?.items ?? []
  const open = all.filter((request) =>
    ["new", "acknowledged", "in_progress"].includes(request.status)
  )
  const overdue = open.filter(
    (request) => ageMinutes(request.createdAt) > CALL_TARGET_MINUTES
  )
  const unassigned = open.filter((request) => !request.assignedToId)

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return all
    if (statusFilter === "open") return open
    return all.filter((request) => request.status === statusFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, statusFilter])

  const nameFor = (id: string | null) =>
    id
      ? ((staff.data ?? []).find((member) => member.id === id)?.name ?? id)
      : null

  return (
    <div className="space-y-4 pt-1">
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {query.isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <KpiSkeleton key={index} />
          ))
        ) : (
          <>
            <KpiCard
              label="Open calls"
              value={open.length}
              tone="mint"
              icon={<BellRing className="size-4" aria-hidden />}
              hint="New → in progress"
            />
            <KpiCard
              label="Overdue"
              value={overdue.length}
              tone={overdue.length > 0 ? "rose" : "sage"}
              icon={<Timer className="size-4" aria-hidden />}
              hint={`Waiting > ${CALL_TARGET_MINUTES}m`}
            />
            <KpiCard
              label="Unassigned"
              value={unassigned.length}
              tone={unassigned.length > 0 ? "amber" : "sage"}
              icon={<UserPlus className="size-4" aria-hidden />}
              hint="No owner yet"
            />
            <KpiCard
              label="Bill requests"
              value={open.filter((request) => request.type === "bill").length}
              tone="sky"
              icon={<CircleAlert className="size-4" aria-hidden />}
              hint="Guests waiting to settle"
            />
          </>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={statusFilter === filter.id}
            onClick={() => setStatusFilter(filter.id)}
            className={cn(
              "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
              statusFilter === filter.id
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {query.isLoading ? (
        <div className="space-y-2" aria-hidden>
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-2xl bg-muted"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EleraCard>
          <EmptyState
            icon={<CircleCheck className="size-5" aria-hidden />}
            title="No calls in this view"
            description="Guest calls from the storefront and waiter app appear here."
          />
        </EleraCard>
      ) : (
        <ul className="space-y-2">
          {filtered.map((request) => {
            const age = ageMinutes(request.createdAt)
            const isOverdue = age > CALL_TARGET_MINUTES
            const owner = nameFor(request.assignedToId)
            return (
              <li
                key={request.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-3",
                  isOverdue
                    ? "border-rose-300/70 dark:border-rose-900/60"
                    : "border-border"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold">
                      {request.tableLabel ?? "Counter"}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                      {request.type}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                      {request.status.replace("_", " ")}
                    </span>
                    {isOverdue && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">
                        overdue {age}m
                      </span>
                    )}
                    {!request.assignedToId &&
                      ["new", "acknowledged"].includes(request.status) && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          unassigned
                        </span>
                      )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-muted-foreground">
                    <span>
                      <AgeTimer
                        iso={request.createdAt}
                        warnAtMin={5}
                        dangerAtMin={CALL_TARGET_MINUTES}
                      />{" "}
                      old
                    </span>
                    <span>Owner · {owner ?? "none"}</span>
                    {request.notes && (
                      <span className="truncate">{request.notes}</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-lg text-[12px]"
                      >
                        {owner ? "Reassign" : "Assign"}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-52 rounded-xl"
                    >
                      <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                        On the team
                      </DropdownMenuLabel>
                      {(staff.data ?? []).map((member) => (
                        <DropdownMenuItem
                          key={member.id}
                          onSelect={() =>
                            actions.mutate({
                              id: request.id,
                              tableLabel: request.tableLabel,
                              type: request.type,
                              assignedToId: member.id,
                              assigneeName: member.name,
                            })
                          }
                        >
                          {member.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {request.status === "new" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg text-[12px]"
                      disabled={actions.isPending}
                      onClick={() =>
                        actions.mutate({
                          id: request.id,
                          tableLabel: request.tableLabel,
                          type: request.type,
                          status: "acknowledged",
                        })
                      }
                    >
                      Acknowledge
                    </Button>
                  )}
                  {request.status !== "completed" && (
                    <Button
                      size="sm"
                      className="rounded-lg text-[12px]"
                      disabled={actions.isPending}
                      onClick={() => setCompleteFor(request)}
                    >
                      Complete
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground">
        Escalation beyond calls (exception queue for payment mismatch, overdue
        prep and rejected orders) arrives with the next phase. Mock data — one
        browser only.
      </p>

      <ReasonDialog
        open={completeFor !== null}
        onOpenChange={(open) => {
          if (!open) setCompleteFor(null)
        }}
        title="Complete guest call"
        description={
          completeFor
            ? `${completeFor.tableLabel ?? "Counter"} · ${completeFor.type}`
            : undefined
        }
        label="Resolution notes"
        placeholder="e.g. water refilled, bill delivered"
        confirmLabel="Complete"
        pending={actions.isPending}
        onConfirm={(notes) => {
          if (completeFor) {
            actions.mutate({
              id: completeFor.id,
              tableLabel: completeFor.tableLabel,
              type: completeFor.type,
              status: "completed",
              resolutionNotes: notes,
            })
          }
          setCompleteFor(null)
        }}
      />
    </div>
  )
}
