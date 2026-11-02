"use client"

/**
 * Table supervision (plan §5.4 detail) — inspect the session, orders, bills
 * and calls; reassign the server, block the table with a reason, and track
 * cleaning. Service actions stay in the waiter workspace.
 */
import * as React from "react"

import Link from "next/link"
import { ArrowUpRight, Ban, Paintbrush, Users } from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import {
  OrderStatusPill,
  PaymentStatusPill,
} from "@/components/dashboard/status-pills"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { balanceOf, paidAmountOf } from "@/lib/manager/attention"
import { formatClock, usd } from "@/lib/manager/format"

import {
  useManagerFloorActions,
  useManagerStaff,
  useManagerTableDetail,
} from "../queries/manager"
import { ReasonDialog } from "../orders/reason-dialog"

export function TableDetailView({ tableId }: { tableId: string }) {
  const {
    table,
    session,
    order,
    requests,
    override,
    assigneeId,
    events,
    isLoading,
  } = useManagerTableDetail(tableId)
  const staff = useManagerStaff()
  const actions = useManagerFloorActions()
  const [blockOpen, setBlockOpen] = React.useState(false)

  const assignee = assigneeId
    ? (staff.data ?? []).find((member) => member.id === assigneeId)?.name
    : null

  if (isLoading) {
    return (
      <div className="space-y-4 pt-1" aria-hidden>
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }

  if (!table) {
    return (
      <EleraCard className="pt-1">
        <EmptyState
          title="Table not found"
          description="This table is not part of the current floor plan."
          action={
            <Button asChild size="sm" className="rounded-lg text-[12px]">
              <Link href="/manager/floor">Back to floor</Link>
            </Button>
          }
        />
      </EleraCard>
    )
  }

  const stateLabel = override?.status ?? (session ? "seated" : table.status)

  return (
    <div className="space-y-4 pt-1">
      {/* Header */}
      <EleraCard className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[18px] font-semibold tracking-tight">
                {table.label}
              </h2>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground capitalize">
                {override?.status ?? (session ? "seated" : table.status)}
              </span>
              {override?.reason && (
                <span className="text-[12px] text-muted-foreground">
                  · {override.reason}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
              <span>{table.floor}</span>
              <span>Capacity {table.capacity}</span>
              {session && (
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" aria-hidden />
                  {session.guests} guests · seated{" "}
                  <AgeTimer
                    iso={session.seatedAt}
                    warnAtMin={90}
                    dangerAtMin={120}
                  />
                </span>
              )}
              {assignee && <span>Server · {assignee}</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-[12px]"
                >
                  {assignee ? "Reassign server" : "Assign server"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl">
                <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                  On the team
                </DropdownMenuLabel>
                {(staff.data ?? []).map((member) => (
                  <DropdownMenuItem
                    key={member.id}
                    onSelect={() =>
                      actions.mutate({
                        kind: "reassign",
                        tableId: table.id,
                        tableLabel: table.label,
                        assigneeId: member.id,
                        assigneeName: member.name,
                      })
                    }
                  >
                    {member.name}
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      {member.role}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {override?.status === "blocked" ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-[12px]"
                disabled={actions.isPending}
                onClick={() =>
                  actions.mutate({
                    kind: "unblock",
                    tableId: table.id,
                    tableLabel: table.label,
                  })
                }
              >
                Unblock
              </Button>
            ) : (
              !session && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-lg text-[12px] text-destructive"
                  disabled={actions.isPending}
                  onClick={() => setBlockOpen(true)}
                >
                  <Ban className="size-3.5" aria-hidden />
                  Block table
                </Button>
              )
            )}

            {!session && override?.status !== "cleaning" && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-[12px]"
                disabled={actions.isPending}
                onClick={() =>
                  actions.mutate({
                    kind: "cleaning",
                    tableId: table.id,
                    tableLabel: table.label,
                  })
                }
              >
                <Paintbrush className="size-3.5" aria-hidden />
                Request cleaning
              </Button>
            )}
            {override?.status === "cleaning" && (
              <Button
                size="sm"
                className="rounded-lg text-[12px]"
                disabled={actions.isPending}
                onClick={() =>
                  actions.mutate({
                    kind: "cleaningDone",
                    tableId: table.id,
                    tableLabel: table.label,
                  })
                }
              >
                Mark clean
              </Button>
            )}

            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-lg text-[12px]"
            >
              <Link href={`/waiter/table/${table.id}`}>
                Waiter workspace
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </EleraCard>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        {/* Session & order */}
        <EleraCard className="p-5">
          <h3 className="text-[14px] font-semibold tracking-tight">
            Session & order
          </h3>
          {!session ? (
            <p className="mt-3 text-[13px] text-muted-foreground">
              No open session. Seat guests from the waiter workspace.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
                <div>
                  <dt className="text-[11px] text-muted-foreground uppercase">
                    Guests
                  </dt>
                  <dd className="mt-0.5 tabular-nums">{session.guests}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground uppercase">
                    Seated
                  </dt>
                  <dd className="mt-0.5">{formatClock(session.seatedAt)}</dd>
                </div>
              </dl>

              {order ? (
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/manager/orders/${order.id}`}
                      className="text-[13px] font-semibold hover:underline"
                    >
                      {order.publicReference}
                    </Link>
                    <div className="flex items-center gap-2">
                      <OrderStatusPill status={order.status} />
                      <PaymentStatusPill status={order.paymentStatus} />
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
                    <span>
                      {order._count?.items ?? order.items?.length ?? 0} items
                    </span>
                    <span>Total {usd(order.total)}</span>
                    <span>Paid {usd(paidAmountOf(order))}</span>
                    {balanceOf(order) > 0 && (
                      <span className="font-medium text-amber-700 dark:text-amber-300">
                        Balance {usd(balanceOf(order))}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  Seated, no order yet.
                </p>
              )}

              {requests.length > 0 && (
                <div>
                  <h4 className="text-[12px] font-medium text-muted-foreground uppercase">
                    Open calls
                  </h4>
                  <ul className="mt-2 space-y-1.5">
                    {requests.map((request) => (
                      <li
                        key={request.id}
                        className="flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
                      >
                        <span className="capitalize">{request.type}</span>
                        <span className="text-muted-foreground">
                          {request.status} ·{" "}
                          <AgeTimer
                            iso={request.createdAt}
                            warnAtMin={5}
                            dangerAtMin={10}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </EleraCard>

        {/* Manager actions on this table */}
        <EleraCard className="p-5">
          <h3 className="text-[14px] font-semibold tracking-tight">
            Manager actions
          </h3>
          {events.length === 0 ? (
            <p className="mt-3 text-[13px] text-muted-foreground">
              No manager actions recorded for this table yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
                >
                  <span className="font-medium">{event.action}</span>
                  {event.reason && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {event.reason}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {" "}
                    · {formatClock(event.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
            State: {stateLabel}. History is never erased by clearing a table;
            cleaning is a separate step.
          </p>
        </EleraCard>
      </div>

      <ReasonDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        title="Block table"
        description={`${table.label} will be removed from service until unblocked.`}
        placeholder="e.g. broken chair, deep clean, private event"
        confirmLabel="Block table"
        pending={actions.isPending}
        onConfirm={(reason) => {
          actions.mutate({
            kind: "block",
            tableId: table.id,
            tableLabel: table.label,
            reason,
          })
          setBlockOpen(false)
        }}
      />
    </div>
  )
}
