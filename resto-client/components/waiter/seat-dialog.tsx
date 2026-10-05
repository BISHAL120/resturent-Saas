"use client"

import * as React from "react"
import { Minus, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { CTA_TEXT } from "./ui"

/** Dialog — pick the party size and open the table. */
export function SeatDialog({
  open,
  onOpenChange,
  tableLabel,
  capacity,
  seating,
  onSeat,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tableLabel: string
  capacity: number
  seating: boolean
  onSeat: (guests: number) => void
}) {
  const [guests, setGuests] = React.useState(Math.min(2, capacity))
  const [wasOpen, setWasOpen] = React.useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setGuests(Math.min(2, capacity))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="waiter-scope w-full gap-0 rounded-[20px] p-5 text-center sm:max-w-sm">
        <DialogHeader className="items-center gap-1">
          <DialogTitle className="text-[18px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
            Seat party
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[var(--waiter-muted)]">
            {tableLabel} · seats {capacity}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-4 py-4">
          <button
            type="button"
            aria-label="Fewer guests"
            disabled={guests <= 1}
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            className="grid size-11 place-items-center rounded-xl border border-[var(--waiter-divider)] text-[var(--waiter-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019] disabled:opacity-40"
          >
            <Minus className="size-4" />
          </button>
          <div className="w-14 text-center text-[28px] font-extrabold tabular-nums text-[var(--waiter-ink)]">
            {guests}
          </div>
          <button
            type="button"
            aria-label="More guests"
            disabled={guests >= capacity}
            onClick={() => setGuests((g) => Math.min(capacity, g + 1))}
            className="grid size-11 place-items-center rounded-xl border border-[var(--waiter-divider)] text-[var(--waiter-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019] disabled:opacity-40"
          >
            <Plus className="size-4" />
          </button>
        </div>

        <Button
          className={cn("h-12 w-full rounded-xl", CTA_TEXT)}
          disabled={seating}
          onClick={() => onSeat(guests)}
        >
          {seating
            ? "Seating…"
            : `Seat ${guests} guest${guests === 1 ? "" : "s"}`}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
