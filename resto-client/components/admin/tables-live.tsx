"use client"

/**
 * Admin tables — floor plan records used by service and seating.
 */
import * as React from "react"

import { QRCodeSVG } from "qrcode.react"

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
  useRevokeTableQr,
  useRotateTableQr,
  useTableQr,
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
  const [qrTable, setQrTable] = React.useState<AdminTable | null>(null)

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
                  onClick={() => setQrTable(table)}
                >
                  QR
                </Button>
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

      {qrTable && (
        <TableQrDialog
          key={qrTable.id}
          table={qrTable}
          onClose={() => setQrTable(null)}
        />
      )}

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

function TableQrDialog({
  table,
  onClose,
}: {
  table: AdminTable
  onClose: () => void
}) {
  const qr = useTableQr(table.id)
  const rotate = useRotateTableQr(table.id)
  const revoke = useRevokeTableQr(table.id)
  const [confirming, setConfirming] = React.useState<null | "rotate" | "revoke">(
    null,
  )

  const data = qr.data
  const active = data?.status === "active"
  const pending = rotate.isPending || revoke.isPending
  const failure = rotate.error ?? revoke.error
  const actionError =
    failure instanceof Error
      ? failure.message
      : failure
        ? "Could not update the QR code."
        : null

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            QR code · {table.label}
          </DialogTitle>
        </DialogHeader>

        {qr.isError ? (
          <div className="space-y-2">
            <p className="text-xs text-destructive">
              {qr.error instanceof Error
                ? qr.error.message
                : "Could not load the QR code."}
            </p>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => void qr.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : !data ? (
          <div className="h-48 animate-pulse rounded-xl bg-muted/40" />
        ) : (
          <div className="space-y-3">
            <div className="qr-print-area flex flex-col items-center gap-3 rounded-xl border border-border bg-white p-4 text-center text-black">
              <p className="text-base font-semibold">{table.label}</p>
              <QRCodeSVG
                value={data.url}
                size={192}
                marginSize={2}
                level="M"
                title={"QR code for " + table.label}
              />
              <p className="text-xs">
                Scan to view the menu and order from this table.
              </p>
              <p className="max-w-full break-all font-mono text-[10px] text-neutral-600">
                {data.url}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={active ? "default" : "secondary"}
                className="text-[10px] capitalize"
              >
                {data.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Version {data.version}
              </span>
              {data.ttlDays > 0 && (
                <span className="text-xs text-muted-foreground">
                  Expires after {data.ttlDays} days
                </span>
              )}
            </div>

            {!active && (
              <p className="text-xs text-destructive">
                This code is revoked. Rotate it to issue a working code.
              </p>
            )}

            {confirming ? (
              <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-xs text-destructive">
                  {confirming === "rotate"
                    ? "Rotate this QR code? Every printed copy stops working immediately."
                    : "Revoke this QR code? Guests cannot order from this table until you rotate it."}
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="ghost"
                    className="rounded-lg"
                    disabled={pending}
                    onClick={() => setConfirming(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    className={
                      confirming === "revoke"
                        ? "rounded-lg bg-rose-600 hover:bg-rose-700"
                        : "rounded-lg"
                    }
                    disabled={pending}
                    onClick={() => {
                      const mutation = confirming === "rotate" ? rotate : revoke
                      mutation.mutate(undefined, {
                        onSuccess: () => setConfirming(null),
                      })
                    }}
                  >
                    {pending
                      ? "Working…"
                      : confirming === "rotate"
                        ? "Rotate"
                        : "Revoke"}
                  </Button>
                </div>
              </div>
            ) : (
              <DialogFooter className="gap-2 sm:gap-2">
                <Button
                  variant="outline"
                  className="rounded-xl"
                  disabled={!active}
                  onClick={() => window.print()}
                >
                  Print
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setConfirming("rotate")}
                >
                  Rotate
                </Button>
                {active && (
                  <Button
                    variant="ghost"
                    className="rounded-xl text-destructive"
                    onClick={() => setConfirming("revoke")}
                  >
                    Revoke
                  </Button>
                )}
              </DialogFooter>
            )}

            {actionError && (
              <p className="text-xs text-destructive">{actionError}</p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
