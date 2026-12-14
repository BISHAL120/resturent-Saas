"use client"

/**
 * Admin reservations — confirm, seat and cancel bookings for the selected day.
 */
import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { ReasonDialog } from "@/components/shared/reason-dialog"

import {
  useAdminReservations,
  useCancelReservation,
  useConfirmReservation,
  useSeatReservation,
  type AdminReservation,
} from "./queries/reservations"

const STATUS_TONE: Record<string, "default" | "secondary" | "outline"> = {
  pending: "secondary",
  confirmed: "default",
  seated: "default",
  cancelled: "outline",
  completed: "outline",
  no_show: "outline",
}

const FILTERS = ["all", "pending", "confirmed", "seated", "cancelled"] as const

function dayRange(date: string): { from: string; to: string } | null {
  if (!date) return null
  const start = new Date(date + "T00:00:00")
  if (Number.isNaN(start.getTime())) return null
  return {
    from: start.toISOString(),
    to: new Date(start.getTime() + 86_400_000).toISOString(),
  }
}

function formatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function ReservationsLive() {
  const [date, setDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [status, setStatus] = React.useState<(typeof FILTERS)[number]>("all")
  const range = dayRange(date)
  const query = useAdminReservations(range, status)
  const confirm = useConfirmReservation()
  const seat = useSeatReservation()
  const cancel = useCancelReservation()
  const [cancelFor, setCancelFor] = React.useState<AdminReservation | null>(null)

  const reservations = query.data ?? []
  const pending = confirm.isPending || seat.isPending

  return (
    <div>
      <PageHeader
        title="Reservations"
        subtitle="Confirm requests, seat parties and release tables."
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium" htmlFor="reservation-date">
            Day
          </label>
          <Input
            id="reservation-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="mt-1 w-44 rounded-xl"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((option) => (
            <Button
              key={option}
              size="sm"
              variant={status === option ? "default" : "outline"}
              className="h-8 rounded-lg text-xs capitalize"
              onClick={() => setStatus(option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>

      {query.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
          <p className="text-sm text-destructive">
            {query.error instanceof Error
              ? query.error.message
              : "Could not load reservations."}
          </p>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-2xl border border-border bg-muted/30"
            />
          ))}
        </div>
      ) : reservations.length === 0 ? (
        <EmptyState
          title="No reservations"
          description="Guest booking requests for this day appear here."
        />
      ) : (
        <ul className="space-y-2">
          {reservations.map((reservation) => (
            <li
              key={reservation.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatTime(reservation.reservationAt)}
                  </span>
                  <span className="text-sm font-semibold">
                    {reservation.guestName}
                  </span>
                  <Badge
                    variant={STATUS_TONE[reservation.status] ?? "secondary"}
                    className="text-[10px] capitalize"
                  >
                    {reservation.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {reservation.partySize} guest
                  {reservation.partySize === 1 ? "" : "s"} ·{" "}
                  {reservation.tableLabel
                    ? "Table " + reservation.tableLabel
                    : "No table"}{" "}
                  · {reservation.guestPhone}
                  {reservation.guestEmail ? " · " + reservation.guestEmail : ""}
                </p>
                {reservation.note && (
                  <p className="text-xs text-muted-foreground">{reservation.note}</p>
                )}
                {reservation.cancelReason && (
                  <p className="text-xs text-destructive">
                    Cancelled: {reservation.cancelReason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {reservation.status === "pending" && (
                  <Button
                    size="sm"
                    className="h-8 rounded-lg"
                    disabled={pending}
                    onClick={() => confirm.mutate(reservation.id)}
                  >
                    Confirm
                  </Button>
                )}
                {["pending", "confirmed"].includes(reservation.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 rounded-lg"
                    disabled={pending}
                    onClick={() => seat.mutate(reservation.id)}
                  >
                    Seat
                  </Button>
                )}
                {["pending", "confirmed", "seated"].includes(reservation.status) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg"
                    disabled={cancel.isPending}
                    onClick={() => setCancelFor(reservation)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {(confirm.isError || seat.isError) && (
        <p className="mt-3 text-xs text-destructive">
          {((confirm.error ?? seat.error) as Error | null)?.message ??
            "Could not update the reservation."}
        </p>
      )}

      <ReasonDialog
        open={cancelFor !== null}
        onOpenChange={(open) => {
          if (!open) setCancelFor(null)
        }}
        title="Cancel reservation?"
        description={
          cancelFor
            ? "Releases " +
              cancelFor.guestName +
              "'s table and cancels the booking."
            : undefined
        }
        confirmLabel="Cancel reservation"
        pending={cancel.isPending}
        onConfirm={(reason) => {
          if (!cancelFor) return
          cancel.mutate(
            { reservationId: cancelFor.id, reason },
            { onSuccess: () => setCancelFor(null) },
          )
        }}
      />
    </div>
  )
}
