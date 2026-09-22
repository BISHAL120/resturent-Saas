"use client"

/**
 * Service Requests client — list with status pill row + per-row actions.
 *
 * Sorted by priority (urgent > high > normal > low) per the API; the pill
 * row lets staff filter by status (`open`, `acknowledged`, `completed`).
 */
import * as React from "react"

import { toast } from "sonner"

import { AgeTimer } from "@/components/dashboard/age-timer"
import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import {
  useServiceRequests,
  useUpdateServiceRequest,
  type ServiceRequest,
} from "@/components/dashboard/queries/service-requests"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"
import { cn } from "@/lib/utils"

type Filter = "open" | "acknowledged" | "completed" | "all"

const FILTERS: { id: Filter; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "acknowledged", label: "Acknowledged" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
]

const TYPE_LABEL: Record<string, string> = {
  water: "Water",
  bill: "Bill",
  cutlery: "Cutlery",
  help: "Help",
  custom: "Custom",
}

const PRIORITY_TONE: Record<string, string> = {
  urgent: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  high: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  normal: "bg-muted text-muted-foreground",
  low: "bg-muted text-muted-foreground",
}

function passesFilter(s: ServiceRequest, f: Filter): boolean {
  if (f === "all") return true
  if (f === "open") return s.status === "new" || s.status === "in_progress"
  return s.status === f
}

export function ServiceRequestsClient() {
  const { branchId, isLoading: branchLoading } = useActiveBranch()
  const [filter, setFilter] = React.useState<Filter>("open")
  const update = useUpdateServiceRequest()

  // We pull a single list (no filter param) and filter on the client side
  // — the API's `status` filter is an exact match, but the UI's "open"
  // tab means (new + in_progress) which the API doesn't model directly.
  const list = useServiceRequests({ branchId, limit: 100 })

  const filtered = React.useMemo(() => {
    return (list.data?.items ?? []).filter((s) => passesFilter(s, filter))
  }, [list.data, filter])

  const columns = React.useMemo<Array<DataTableColumn<ServiceRequest>>>(
    () => [
      {
        id: "type",
        header: "Type",
        cell: (r) => (
          <span className="font-medium">{TYPE_LABEL[r.type] ?? r.type}</span>
        ),
        sortValue: (r) => r.type,
      },
      {
        id: "priority",
        header: "Priority",
        cell: (r) => (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium capitalize",
              PRIORITY_TONE[r.priority],
            )}
          >
            {r.priority}
          </span>
        ),
        sortValue: (r) => ({ urgent: 4, high: 3, normal: 2, low: 1 })[r.priority] ?? 0,
      },
      {
        id: "notes",
        header: "Notes",
        cell: (r) => r.notes ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: "created",
        header: "Age",
        align: "right",
        cell: (r) => <AgeTimer iso={r.createdAt} />,
        sortValue: (r) => r.createdAt,
      },
      {
        id: "actions",
        header: "",
        align: "right",
        cell: (r) => (
          <div className="inline-flex gap-1.5">
            {r.status === "new" && (
              <Button
                size="sm"
                variant="outline"
                disabled={update.isPending}
                onClick={(e) => {
                  e.stopPropagation()
                  update.mutate(
                    { id: r.id, status: "acknowledged" },
                    {
                      onSuccess: () => toast.success("Acknowledged"),
                      onError: (e) => toast.error((e as Error).message),
                    },
                  )
                }}
                className="rounded-xl"
              >
                Ack
              </Button>
            )}
            {(r.status === "new" || r.status === "acknowledged") && (
              <Button
                size="sm"
                disabled={update.isPending}
                onClick={(e) => {
                  e.stopPropagation()
                  update.mutate(
                    { id: r.id, status: "completed" },
                    {
                      onSuccess: () => toast.success("Resolved"),
                      onError: (e) => toast.error((e as Error).message),
                    },
                  )
                }}
                className="rounded-xl"
              >
                Resolve
              </Button>
            )}
          </div>
        ),
        disableSort: true,
      },
    ],
    [update],
  )

  if (branchLoading) {
    return <DataTable loading columns={columns} rows={[]} />
  }
  if (!branchId) {
    return (
      <EmptyState
        title="No branch selected"
        description="Create a branch from Settings to receive service requests."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "px-3 h-8 rounded-full text-[12px] font-medium border transition-colors",
              filter === f.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={list.isLoading}
        getRowId={(r) => r.id}
        defaultSort={{ id: "created", dir: "asc" }}
        emptyState={
          <EmptyState
            title="No requests here"
            description="When guests tap water / bill / help, they'll appear in real time."
          />
        }
      />
    </div>
  )
}
