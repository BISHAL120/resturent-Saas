"use client"

/**
 * Manager availability — toggle menu items during service.
 */
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { useManagerAvailability, useSetManagerAvailability } from "../queries/live"

export function AvailabilityLive() {
  const query = useManagerAvailability()
  const toggle = useSetManagerAvailability()
  const categories = query.data ?? []

  return (
    <div>
      <PageHeader
        title="Availability"
        subtitle="Mark items sold out or available while service runs."
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load the menu."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No menu items"
          description="An admin needs to add menu items first."
        />
      ) : (
        <div className="space-y-4">
          {categories.map((category) => (
            <section
              key={category.id}
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <header className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5">
                <h2 className="text-sm font-semibold">{category.name}</h2>
                <span className="text-xs text-muted-foreground">
                  {category.items.length} item{category.items.length === 1 ? "" : "s"}
                </span>
              </header>
              <ul className="divide-y divide-border">
                {category.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatMoney(item.priceMinor)} · {item.station}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={item.available ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {item.available ? "Available" : "Sold out"}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg"
                        disabled={toggle.isPending}
                        onClick={() =>
                          toggle.mutate({
                            itemId: item.id,
                            available: !item.available,
                          })
                        }
                      >
                        {item.available ? "Sell out" : "Restore"}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {toggle.isError && (
        <p className="mt-3 text-xs text-destructive">
          {toggle.error instanceof Error ? toggle.error.message : "Could not update availability."}
        </p>
      )}
    </div>
  )
}
