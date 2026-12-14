"use client"

/**
 * Admin kitchen monitor — read-only view of open items by station.
 */
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { fulfillmentLabel } from "@/lib/storefront"
import { useNow } from "@/lib/use-now"

import {
  countItems,
  formatAge,
  groupTickets,
  ticketAgeSeconds,
} from "@/components/kitchen/group"
import { useAdminKdsTickets } from "./queries/kds"

export function KdsLive() {
  const query = useAdminKdsTickets()
  const now = useNow(1_000)

  const stations = groupTickets(query.data ?? [])

  return (
    <div>
      <PageHeader
        title="Kitchen display"
        subtitle="Monitor only. Kitchen staff act on /kitchen."
        actions={
          <Badge variant="outline" className="rounded-lg text-xs">
            {countItems(stations)} open items
          </Badge>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load tickets."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : stations.length === 0 ? (
        <EmptyState
          title="Kitchen is clear"
          description="Accepted orders with open items appear here."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {stations.map((station) => (
            <section
              key={station.station}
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
                {station.tickets.map((ticket) => {
                  const age = now === null ? null : ticketAgeSeconds(ticket, now)
                  return (
                    <article key={ticket.orderId} className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {ticket.publicReference}
                          </p>
                          <p className="text-xs font-medium">
                            {ticket.tableLabel ?? fulfillmentLabel(ticket.channel)}
                          </p>
                        </div>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {age === null ? "--:--" : formatAge(age)}
                        </span>
                      </div>
                      <ul className="space-y-1">
                        {ticket.items.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                            <span className="min-w-0">
                              <span className="tabular-nums">{item.quantity}×</span>{" "}
                              {item.name}
                            </span>
                            <Badge variant="secondary" className="text-[10px] capitalize">
                              {item.status}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
