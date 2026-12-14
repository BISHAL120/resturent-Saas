"use client"

/**
 * Kitchen display. Tickets are polled every 5s and grouped per station; the
 * kitchen may start pending items on accepted orders and mark them ready.
 */
import * as React from "react"

import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { fulfillmentLabel } from "@/lib/storefront"
import { useNow } from "@/lib/use-now"

import { countItems, formatAge, groupTickets, ticketAgeSeconds } from "./group"
import { useKitchenItemAction, useKitchenTickets } from "./queries/tickets"
import type { KitchenItem, KitchenTicket } from "./types"

export function KitchenBoard() {
  const ticketsQuery = useKitchenTickets()
  const start = useKitchenItemAction("start")
  const ready = useKitchenItemAction("ready")
  const now = useNow(1_000)

  const stations = React.useMemo(
    () => groupTickets(ticketsQuery.data ?? []),
    [ticketsQuery.data],
  )
  const itemCount = countItems(stations)

  if (ticketsQuery.isPending) {
    return (
      <div className="p-6">
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading tickets…
        </div>
      </div>
    )
  }

  if (ticketsQuery.isError) {
    return (
      <div className="p-6">
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm font-medium text-destructive">
            {ticketsQuery.error instanceof Error
              ? ticketsQuery.error.message
              : "Could not load the kitchen queue."}
          </p>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => void ticketsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kitchen display</h1>
          <p className="text-sm text-muted-foreground">
            {itemCount === 0
              ? "No open items."
              : itemCount + " open item" + (itemCount === 1 ? "" : "s") + " · oldest first"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-lg text-xs"
            asChild
          >
            <Link href="/kitchen/shifts">My shifts</Link>
          </Button>
          <Badge variant="outline" className="rounded-lg px-2.5 py-1 text-xs">
            Auto-refresh 5s
          </Badge>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {itemCount} open kitchen items
      </p>

      {stations.length === 0 ? (
        <EmptyState
          title="Kitchen is clear"
          description="New tickets appear here as soon as a manager accepts an order."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stations.map((station) => (
            <section
              key={station.station}
              aria-label={station.station + " station"}
              className="rounded-2xl border border-border bg-card overflow-hidden"
            >
              <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
                <h2 className="text-sm font-semibold">{station.station}</h2>
                <span className="text-xs text-muted-foreground">
                  {station.tickets.length} ticket
                  {station.tickets.length === 1 ? "" : "s"}
                </span>
              </header>

              <div className="divide-y divide-border">
                {station.tickets.map((ticket) => (
                  <TicketCard
                    key={ticket.orderId}
                    ticket={ticket}
                    now={now}
                    pendingItemId={
                      start.isPending
                        ? (start.variables as string)
                        : ready.isPending
                          ? (ready.variables as string)
                          : null
                    }
                    onStart={(itemId) => start.mutate(itemId)}
                    onReady={(itemId) => ready.mutate(itemId)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {(start.isError || ready.isError) && (
        <p className="text-xs text-destructive">
          {((start.error ?? ready.error) as Error | null)?.message ??
            "Could not update the item."}
        </p>
      )}
    </div>
  )
}

function TicketCard({
  ticket,
  now,
  pendingItemId,
  onStart,
  onReady,
}: {
  ticket: KitchenTicket
  now: number | null
  pendingItemId: string | null
  onStart: (itemId: string) => void
  onReady: (itemId: string) => void
}) {
  const age = now === null ? null : ticketAgeSeconds(ticket, now)
  const urgent = age !== null && age > 10 * 60

  return (
    <article className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs text-muted-foreground">
            {ticket.publicReference}
          </p>
          <p className="text-sm font-semibold">
            {ticket.tableLabel ?? fulfillmentLabel(ticket.channel)}
          </p>
        </div>
        <span
          className={
            "font-mono text-xs tabular-nums " +
            (urgent ? "text-destructive font-semibold" : "text-muted-foreground")
          }
          aria-label="ticket age"
        >
          {age === null ? "--:--" : formatAge(age)}
        </span>
      </div>

      <ul className="space-y-2">
        {ticket.items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            disabled={pendingItemId === item.id}
            onStart={onStart}
            onReady={onReady}
          />
        ))}
      </ul>
    </article>
  )
}

function ItemRow({
  item,
  disabled,
  onStart,
  onReady,
}: {
  item: KitchenItem
  disabled: boolean
  onStart: (itemId: string) => void
  onReady: (itemId: string) => void
}) {
  return (
    <li className="rounded-xl border border-border/70 bg-background px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            <span className="tabular-nums">{item.quantity}×</span> {item.name}
          </p>
          {item.notes && (
            <p className="mt-0.5 text-xs text-muted-foreground">{item.notes}</p>
          )}
        </div>
        <Badge
          variant={item.status === "preparing" ? "default" : "secondary"}
          className="shrink-0 text-[10px]"
        >
          {item.status === "preparing" ? "Preparing" : "New"}
        </Badge>
      </div>

      <div className="mt-2 flex justify-end">
        {item.status === "pending" ? (
          <Button
            size="sm"
            className="h-8 rounded-lg"
            disabled={disabled}
            onClick={() => onStart(item.id)}
          >
            Start
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            className="h-8 rounded-lg"
            disabled={disabled}
            onClick={() => onReady(item.id)}
          >
            Ready
          </Button>
        )}
      </div>
    </li>
  )
}
