"use client"

/**
 * Admin tables — floor plan records used by service and seating.
 */
import * as React from "react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

import {
  useAdminTables,
  useCreateTable,
  useDeleteTable,
  useUpdateTable,
  type AdminTable,
} from "./queries/tables"

export function TablesLive() {
  const query = useAdminTables()
  const create = useCreateTable()
  const update = useUpdateTable()
  const remove = useDeleteTable()

  const [editing, setEditing] = React.useState<AdminTable | "new" | null>(null)
  const [deleting, setDeleting] = React.useState<AdminTable | null>(null)

  const tables = query.data ?? []

  return (
    <div>
      <PageHeader
        title="Tables"
        subtitle="Floor plan records. Seating happens in the waiter and manager panels."
        actions={
          <Button className="rounded-xl" onClick={() => setEditing("new")}>
            Add table
          </Button>
        }
      />

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error ? query.error.message : "Could not load tables."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-muted/30" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <EmptyState
          title="No tables yet"
          description="Add tables so guests can be seated and orders tied to a session."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <article
              key={table.id}
              className="rounded-2xl border border-border bg-card p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">{table.label}</h2>
                  <p className="text-xs text-muted-foreground">
                    {table.zone} · {table.seats} seats
                  </p>
                </div>
                <Badge
                  variant={table.status === "occupied" ? "default" : "secondary"}
                  className="text-[10px] capitalize"
                >
                  {table.status}
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground">
                {table.session ? "Open session" : "No session"}
              </p>

              <div className="flex justify-end gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg"
                  onClick={() => setEditing(table)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-lg text-destructive"
                  onClick={() => setDeleting(table)}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {(update.isError || remove.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((update.error ?? remove.error) as Error | null)?.message ??
            "Could not update the table."}
        </p>
      )}

      <TableDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        table={editing}
        onClose={() => setEditing(null)}
        onCreate={(input) => create.mutate(input, { onSuccess: () => setEditing(null) })}
        onUpdate={(input) => update.mutate(input, { onSuccess: () => setEditing(null) })}
        pending={create.isPending || update.isPending}
        error={create.error ?? update.error}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Delete table?"
        description={
          deleting
            ? "Removes " + deleting.label + ". Tables with an open session cannot be deleted."
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }}
      />
    </div>
  )
}

function TableDialog({
  table,
  onClose,
  onCreate,
  onUpdate,
  pending,
  error,
}: {
  table: AdminTable | "new" | null
  onClose: () => void
  onCreate: (input: { label: string; zone: string; seats: number }) => void
  onUpdate: (input: {
    tableId: string
    label: string
    zone: string
    seats: number
  }) => void
  pending: boolean
  error: unknown
}) {
  const isNew = table === "new"
  const existing = table && table !== "new" ? table : null

  const [label, setLabel] = React.useState(existing?.label ?? "")
  const [zone, setZone] = React.useState(existing?.zone ?? "Main")
  const [seats, setSeats] = React.useState(existing?.seats ?? 2)

  return (
    <Dialog
      open={table !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            {isNew ? "Add table" : "Edit table"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="table-label">
            Label
          </label>
          <Input
            id="table-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Table 4"
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="table-zone">
            Zone
          </label>
          <Input
            id="table-zone"
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            className="rounded-xl"
          />

          <label className="block text-xs font-medium" htmlFor="table-seats">
            Seats
          </label>
          <Input
            id="table-seats"
            type="number"
            min={1}
            max={30}
            value={seats}
            onChange={(event) => setSeats(Number(event.target.value))}
            className="rounded-xl"
          />

          {error ? (
            <p className="text-xs text-destructive">
              {error instanceof Error ? error.message : "Could not save the table."}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            disabled={pending || label.trim() === "" || zone.trim() === "" || seats < 1}
            onClick={() => {
              if (isNew) {
                onCreate({ label: label.trim(), zone: zone.trim(), seats })
              } else if (existing) {
                onUpdate({
                  tableId: existing.id,
                  label: label.trim(),
                  zone: zone.trim(),
                  seats,
                })
              }
            }}
          >
            {pending ? "Saving…" : isNew ? "Add table" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
