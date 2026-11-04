"use client"

/**
 * Manager activity — read-only audit feed.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { useManagerActivity } from "../queries/live"

export function ActivityLive() {
  const [draft, setDraft] = React.useState("")
  const [action, setAction] = React.useState("")
  const query = useManagerActivity(action)

  const rows = query.data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Activity log"
        subtitle="Audited changes across the workspace."
      />

      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setAction(draft.trim())
        }}
      >
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Filter by action, e.g. order.accepted"
          aria-label="Filter activity by action"
          className="max-w-sm rounded-xl font-mono text-xs"
        />
        <Button type="submit" variant="outline" className="rounded-xl">
          Filter
        </Button>
        {action && (
          <Button
            type="button"
            variant="ghost"
            className="rounded-xl"
            onClick={() => {
              setAction("")
              setDraft("")
            }}
          >
            Clear
          </Button>
        )}
      </form>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load activity."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No activity yet"
          description="State changes are recorded here as staff act."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Action</th>
                <th className="px-4 py-2.5 font-medium">Entity</th>
                <th className="px-4 py-2.5 font-medium">Actor</th>
                <th className="px-4 py-2.5 font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-mono text-xs">{row.action}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.entityType}
                    <span className="ml-1 text-[10px]">
                      {row.entityId.slice(0, 8)}…
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-muted-foreground">
                    {row.actorRole}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                    {row.createdAt.slice(0, 16).replace("T", " ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
