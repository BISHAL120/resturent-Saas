"use client"

/**
 * Guest reservation request: pick a slot, get a table assigned by the server,
 * then manage or cancel the booking from the same screen.
 */
import * as React from "react"

import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"

import {
  useCancelGuestReservation,
  useCreateReservation,
  useGuestReservations,
} from "./reservation-queries"
import { useGuestVisitor } from "./visitor"

const STATUS_TONE: Record<string, "default" | "secondary" | "outline"> = {
  pending: "secondary",
  confirmed: "default",
  seated: "default",
  cancelled: "outline",
  completed: "outline",
  no_show: "outline",
}

function formatWhen(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function ReserveView() {
  const { visitorId } = useGuestVisitor()
  const list = useGuestReservations(visitorId)
  const create = useCreateReservation()
  const cancel = useCancelGuestReservation(visitorId)

  const [guestName, setGuestName] = React.useState("")
  const [guestPhone, setGuestPhone] = React.useState("")
  const [guestEmail, setGuestEmail] = React.useState("")
  const [partySize, setPartySize] = React.useState(2)
  const [when, setWhen] = React.useState("")
  const [note, setNote] = React.useState("")

  const valid =
    guestName.trim() !== "" &&
    guestPhone.trim() !== "" &&
    when !== "" &&
    partySize >= 1 &&
    partySize <= 20 &&
    Boolean(visitorId)

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-6">
      <PageHeader
        title="Reserve a table"
        subtitle="We assign the best fitting table for your party."
        actions={
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/">Back to menu</Link>
          </Button>
        }
      />

      <form
        className="mt-4 space-y-3 rounded-2xl border border-border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!valid || !visitorId) return
          const date = new Date(when)
          if (Number.isNaN(date.getTime())) return
          create.mutate(
            {
              visitorId,
              guestName: guestName.trim(),
              guestPhone: guestPhone.trim(),
              partySize,
              reservationAt: date.toISOString(),
              ...(guestEmail.trim() ? { guestEmail: guestEmail.trim() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            },
            {
              onSuccess: () => {
                setGuestName("")
                setGuestPhone("")
                setGuestEmail("")
                setNote("")
                setWhen("")
              },
            },
          )
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium" htmlFor="reservation-name">
              Name
            </label>
            <Input
              id="reservation-name"
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
              className="mt-1 rounded-xl"
              placeholder="Ayesha Rahman"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="reservation-phone">
              Phone
            </label>
            <Input
              id="reservation-phone"
              type="tel"
              value={guestPhone}
              onChange={(event) => setGuestPhone(event.target.value)}
              className="mt-1 rounded-xl"
              placeholder="+8801700000001"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="reservation-email">
              Email (optional)
            </label>
            <Input
              id="reservation-email"
              type="email"
              value={guestEmail}
              onChange={(event) => setGuestEmail(event.target.value)}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="reservation-party">
              Party size
            </label>
            <Input
              id="reservation-party"
              type="number"
              min={1}
              max={20}
              value={partySize}
              onChange={(event) => setPartySize(Number(event.target.value))}
              className="mt-1 rounded-xl"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="reservation-when">
            Date and time
          </label>
          <Input
            id="reservation-when"
            type="datetime-local"
            value={when}
            onChange={(event) => setWhen(event.target.value)}
            className="mt-1 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="reservation-note">
            Notes (optional)
          </label>
          <textarea
            id="reservation-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
          />
        </div>

        {create.isError && (
          <p className="text-sm text-destructive">
            {create.error instanceof Error
              ? create.error.message
              : "Could not request the reservation."}
          </p>
        )}

        {create.isSuccess && (
          <p className="text-sm text-emerald-600">
            Request received for {create.data.partySize} at{" "}
            {formatWhen(create.data.reservationAt)} · table{" "}
            {create.data.tableLabel ?? "assigned soon"}.
          </p>
        )}

        <Button type="submit" className="rounded-xl" disabled={!valid || create.isPending}>
          {create.isPending ? "Requesting…" : "Request reservation"}
        </Button>
      </form>

      <section className="mt-6">
        <h2 className="text-sm font-semibold">Your reservations</h2>
        {list.isError ? (
          <p className="mt-2 text-xs text-destructive">
            {list.error instanceof Error ? list.error.message : "Could not load reservations."}
          </p>
        ) : list.isPending ? (
          <div className="mt-2 h-24 animate-pulse rounded-2xl border border-border bg-muted/30" />
        ) : (list.data?.length ?? 0) === 0 ? (
          <div className="mt-2">
            <EmptyState
              title="No reservations yet"
              description="Requests you make on this device appear here."
            />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-2xl border border-border bg-card">
            {list.data?.map((reservation) => (
              <li
                key={reservation.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium">
                    {formatWhen(reservation.reservationAt)} · {reservation.partySize} guest
                    {reservation.partySize === 1 ? "" : "s"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Table {reservation.tableLabel ?? "TBD"}
                    {reservation.note ? " · " + reservation.note : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={STATUS_TONE[reservation.status] ?? "secondary"}
                    className="text-[10px] capitalize"
                  >
                    {reservation.status.replace("_", " ")}
                  </Badge>
                  {["pending", "confirmed"].includes(reservation.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(reservation.id)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {cancel.isError && (
          <p className="mt-2 text-xs text-destructive">
            {cancel.error instanceof Error ? cancel.error.message : "Could not cancel."}
          </p>
        )}
      </section>
    </div>
  )
}
