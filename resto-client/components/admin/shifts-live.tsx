"use client"

/**
 * Admin shifts — weekly schedule with create/edit/delete.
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

import { useAdminEmployees, type AdminEmployee } from "./queries/live"
import {
  useAdminShifts,
  useCreateShift,
  useDeleteShift,
  useUpdateShift,
  type AdminShift,
} from "./queries/shifts"

function startOfWeek(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  const offset = (next.getDay() + 6) % 7
  next.setDate(next.getDate() - offset)
  return next
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function toLocalInput(value: string | Date): string {
  const date = new Date(value)
  const pad = (part: number) => String(part).padStart(2, "0")
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  )
}

function defaultWindow(): { startsAt: string; endsAt: string } {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  start.setHours(start.getHours() + 1)
  return {
    startsAt: toLocalInput(start),
    endsAt: toLocalInput(new Date(start.getTime() + 8 * 3600_000)),
  }
}

function formatDay(value: string): string {
  const date =
    value.length === 10 ? new Date(value + "T00:00:00") : new Date(value)
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(date)
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))
}

export function ShiftsLive() {
  const [anchor, setAnchor] = React.useState(() => startOfWeek(new Date()))
  const [editing, setEditing] = React.useState<AdminShift | "new" | null>(null)
  const [deleting, setDeleting] = React.useState<AdminShift | null>(null)

  const range = React.useMemo(
    () => ({
      from: anchor.toISOString(),
      to: addDays(anchor, 7).toISOString(),
    }),
    [anchor],
  )
  const query = useAdminShifts(range)
  const employees = useAdminEmployees()
  const remove = useDeleteShift()

  const groups = React.useMemo(() => {
    const map = new Map<string, AdminShift[]>()
    for (const shift of query.data ?? []) {
      const key = toLocalInput(shift.startsAt).slice(0, 10)
      const list = map.get(key) ?? []
      list.push(shift)
      map.set(key, list)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [query.data])

  return (
    <div>
      <PageHeader
        title="Shifts"
        subtitle="Weekly staff schedule. Staff see their own shifts in their panel."
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              onClick={() => setAnchor(startOfWeek(addDays(anchor, -7)))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              onClick={() => setAnchor(startOfWeek(new Date()))}
            >
              This week
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              onClick={() => setAnchor(startOfWeek(addDays(anchor, 7)))}
            >
              Next
            </Button>
            <Button className="h-8 rounded-lg text-xs" onClick={() => setEditing("new")}>
              Add shift
            </Button>
          </div>
        }
      />

      <p className="mb-4 text-xs text-muted-foreground">
        {anchor.toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        })}{" "}
        –{" "}
        {addDays(anchor, 6).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
      </p>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error
              ? query.error.message
              : "Could not load shifts."}
          </p>
          <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-2xl border border-border bg-muted/30"
            />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          title="No shifts this week"
          description="Add shifts so staff know when they are rostered."
        />
      ) : (
        <div className="space-y-5">
          {groups.map(([day, shifts]) => (
            <section key={day}>
              <h2 className="mb-2 text-sm font-semibold">{formatDay(day)}</h2>
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {shifts.map((shift) => (
                  <li
                    key={shift.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {formatTime(shift.startsAt)} – {formatTime(shift.endsAt)} ·{" "}
                        {shift.employeeName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {shift.roleTitle ?? "Shift"}
                        {shift.station ? " · " + shift.station : ""}
                        {shift.notes ? " · " + shift.notes : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={shift.status === "scheduled" ? "secondary" : "outline"}
                        className="text-[10px] capitalize"
                      >
                        {shift.status}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg"
                        onClick={() => setEditing(shift)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 rounded-lg text-destructive"
                        onClick={() => setDeleting(shift)}
                      >
                        Delete
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {(remove.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {(remove.error as Error | null)?.message ?? "Could not delete the shift."}
        </p>
      )}

      <ShiftDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        shift={editing}
        employees={employees.data ?? []}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Delete shift?"
        description={
          deleting
            ? "Removes " +
              deleting.employeeName +
              "'s shift on " +
              formatDay(deleting.startsAt) +
              "."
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

function ShiftDialog({
  shift,
  employees,
  onClose,
}: {
  shift: AdminShift | "new" | null
  employees: AdminEmployee[]
  onClose: () => void
}) {
  const create = useCreateShift()
  const update = useUpdateShift()
  const existing = shift && shift !== "new" ? shift : null
  const fallback = React.useMemo(() => defaultWindow(), [])

  const [employeeId, setEmployeeId] = React.useState(
    existing?.employeeId ?? employees[0]?.id ?? "",
  )
  const [startsAt, setStartsAt] = React.useState(
    existing ? toLocalInput(existing.startsAt) : fallback.startsAt,
  )
  const [endsAt, setEndsAt] = React.useState(
    existing ? toLocalInput(existing.endsAt) : fallback.endsAt,
  )
  const [roleTitle, setRoleTitle] = React.useState(existing?.roleTitle ?? "")
  const [station, setStation] = React.useState(existing?.station ?? "")
  const [notes, setNotes] = React.useState(existing?.notes ?? "")

  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const valid =
    employeeId !== "" &&
    !Number.isNaN(start.getTime()) &&
    !Number.isNaN(end.getTime()) &&
    end > start

  const pending = create.isPending || update.isPending
  const error = create.error ?? update.error

  function submit() {
    if (!valid) return
    const body = {
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      ...(roleTitle.trim() ? { roleTitle: roleTitle.trim() } : {}),
      ...(station.trim() ? { station: station.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }
    if (existing) {
      update.mutate(
        { shiftId: existing.id, ...body },
        { onSuccess: onClose },
      )
    } else {
      create.mutate({ employeeId, ...body }, { onSuccess: onClose })
    }
  }

  return (
    <Dialog
      open={shift !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">
            {existing ? "Edit shift" : "Add shift"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium" htmlFor="shift-employee">
            Employee
          </label>
          <select
            id="shift-employee"
            value={employeeId}
            disabled={Boolean(existing)}
            onChange={(event) => setEmployeeId(event.target.value)}
            className="h-9 w-full rounded-xl border border-border bg-card px-2 text-sm disabled:opacity-60"
          >
            <option value="">Select an employee…</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.name} · {employee.roleTitle}
              </option>
            ))}
          </select>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium" htmlFor="shift-start">
                Starts
              </label>
              <Input
                id="shift-start"
                type="datetime-local"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="shift-end">
                Ends
              </label>
              <Input
                id="shift-end"
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium" htmlFor="shift-role">
                Role
              </label>
              <Input
                id="shift-role"
                value={roleTitle}
                onChange={(event) => setRoleTitle(event.target.value)}
                placeholder="Waiter"
                className="mt-1 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium" htmlFor="shift-station">
                Station
              </label>
              <Input
                id="shift-station"
                value={station}
                onChange={(event) => setStation(event.target.value)}
                placeholder="Floor"
                className="mt-1 rounded-xl"
              />
            </div>
          </div>

          <label className="block text-xs font-medium" htmlFor="shift-notes">
            Notes
          </label>
          <Input
            id="shift-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className="rounded-xl"
          />

          {end <= start && startsAt !== "" && endsAt !== "" && (
            <p className="text-xs text-destructive">End must be after the start.</p>
          )}
          {error && (
            <p className="text-xs text-destructive">
              {error instanceof Error ? error.message : "Could not save the shift."}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          <Button className="rounded-xl" disabled={pending || !valid} onClick={submit}>
            {pending ? "Saving…" : existing ? "Save changes" : "Add shift"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
