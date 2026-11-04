"use client"

/**
 * Admin guest-service monitor — acknowledge and resolve calls across the floor.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useNow } from "@/lib/use-now"
import { minutesSince } from "@/lib/time"

import {
  useAcknowledgeRequest,
  useAdminServiceRequests,
  useResolveRequest,
} from "./queries/service"

const FILTERS = [
  { id: "open", label: "Open" },
  { id: "acknowledged", label: "Acknowledged" },
  { id: "resolved", label: "Resolved" },
] as const

export function ServiceRequestsLive() {
  const [status, setStatus] = React.useState<(typeof FILTERS)[number]["id"]>("open")
  const query = useAdminServiceRequests(status)
  const acknowledge = useAcknowledgeRequest()
  const resolve = useResolveRequest()
  const now = useNow(30_000)

  const requests = query.data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Guest service"
        subtitle="Water, bill, assistance and cutlery calls. Refreshes every 10s."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((option) => (
          <Button
            key={option.id}
            size="sm"
            variant={status === option.id ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setStatus(option.id)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load requests."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : requests.length === 0 ? (
        <EmptyState
          title="Queue is clear"
          description="Guest calls appear here as soon as they tap for service."
        />
      ) : (
        <div className="space-y-2">
          {requests.map((request) => {
            const age = now === null ? null : minutesSince(request.createdAt, now)
            return (
              <article
                key={request.id}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium capitalize">{request.type}</span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {request.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {request.tableLabel ?? "No table"}
                    {request.note ? " · " + request.note : ""}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {age === null ? "—" : age + "m"} ago
                  </p>
                </div>

                <div className="flex gap-2 sm:justify-end">
                  {request.status === "open" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg"
                      disabled={acknowledge.isPending}
                      onClick={() => acknowledge.mutate(request.id)}
                    >
                      Acknowledge
                    </Button>
                  )}
                  {request.status !== "resolved" && (
                    <Button
                      size="sm"
                      className="h-8 rounded-lg"
                      disabled={resolve.isPending}
                      onClick={() => resolve.mutate(request.id)}
                    >
                      Resolve
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {(acknowledge.isError || resolve.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((acknowledge.error ?? resolve.error) as Error | null)?.message ??
            "Could not update the request."}
        </p>
      )}
    </div>
  )
}
