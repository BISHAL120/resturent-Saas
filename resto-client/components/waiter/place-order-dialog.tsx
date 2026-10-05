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

import { CustomerCombobox } from "./customer-combobox"
import type { WaiterCustomer } from "./queries/customers"
import type { PlaceOrderCustomer } from "./queries/ticket"
import { CTA_TEXT } from "./ui"

export type PlaceOrderPayload = {
  /** Omit when the waiter left party size unset. */
  guests?: number
  customer: PlaceOrderCustomer
}

/**
 * Place Order dialog — the optional customer capture + party size step of
 * the ordering flow. Built on the shadcn Dialog; Skip places the order
 * without customer details.
 *
 * Mount with a fresh `key` from the parent so state resets per opening.
 */
export function PlaceOrderDialog({
  open,
  onOpenChange,
  mode,
  subtitle,
  initialPartySize,
  initialCustomer,
  placing,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "place" | "edit"
  subtitle: string
  initialPartySize: number | null
  initialCustomer: WaiterCustomer | null
  placing: boolean
  onSubmit: (payload: PlaceOrderPayload) => Promise<void>
}) {
  const [guests, setGuests] = React.useState(initialPartySize ?? 0)
  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [selected, setSelected] = React.useState<WaiterCustomer | null>(
    initialCustomer,
  )

  function buildCustomer(): PlaceOrderCustomer {
    if (selected) return { mode: "existing", id: selected.id }
    if (name.trim() || phone.trim()) return { mode: "new", name, phone }
    return { mode: "skip" }
  }

  async function submit(customer: PlaceOrderCustomer) {
    try {
      await onSubmit({
        guests: guests > 0 ? guests : undefined,
        customer,
      })
      onOpenChange(false)
    } catch {
      // The caller surfaces the error toast; keep the dialog open.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          // `sm:max-w-*` so phones keep the dialog's built-in side insets.
          "waiter-scope flex max-h-[85dvh] w-full flex-col gap-0 overflow-hidden rounded-[20px] p-0 sm:max-w-md",
        )}
      >
        <DialogHeader className="border-b border-[var(--waiter-divider)] pr-12 pl-5 pt-4 pb-3 text-left">
          <DialogTitle className="text-[18px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
            {mode === "place" ? "Place order" : "Customer details"}
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[var(--waiter-muted)]">
            {subtitle}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Party size — optional */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--waiter-divider)] p-3">
            <div>
              <div className="text-[13px] font-bold text-[var(--waiter-ink)]">
                Party size
                <span className="ml-1.5 text-[10px] font-semibold tracking-wide text-[var(--waiter-muted)] uppercase">
                  Optional
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--waiter-muted)]">
                Prefilled from the seating
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Fewer guests"
                disabled={guests <= 0}
                onClick={() => setGuests((g) => Math.max(0, g - 1))}
                className="grid size-10 place-items-center rounded-lg border border-[var(--waiter-divider)] text-[var(--waiter-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019] disabled:opacity-40"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-12 text-center text-[15px] font-extrabold tabular-nums text-[var(--waiter-ink)]">
                {guests > 0 ? guests : "—"}
              </span>
              <button
                type="button"
                aria-label="More guests"
                onClick={() => setGuests((g) => Math.min(20, g + 1))}
                className="grid size-10 place-items-center rounded-lg border border-[var(--waiter-divider)] text-[var(--waiter-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019]"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>

          {/* Customer profile — optional */}
          <div className="space-y-3 rounded-xl border border-dashed border-[var(--waiter-divider)] p-3">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-bold text-[var(--waiter-ink)]">
                Customer
              </div>
              <span className="text-[10px] font-semibold tracking-wide text-[var(--waiter-muted)] uppercase">
                Optional
              </span>
            </div>
            <p className="text-[11px] text-[var(--waiter-muted)]">
              Search a guest by name or phone to link this order, or create a
              new profile from what you type.
            </p>
            <CustomerCombobox
              name={name}
              phone={phone}
              selected={selected}
              onNameChange={setName}
              onPhoneChange={setPhone}
              onSelect={setSelected}
            />
          </div>
        </div>

        <div className="border-t border-[var(--waiter-divider)] p-4">
          <div className="flex items-center gap-3">
            {(mode === "place" || initialCustomer) && (
              <button
                type="button"
                disabled={placing}
                onClick={() => submit({ mode: "skip" })}
                className="h-12 shrink-0 rounded-xl border border-[var(--waiter-divider)] px-5 text-[12px] font-extrabold tracking-[0.08em] text-[var(--waiter-muted)] uppercase transition-colors hover:border-[var(--waiter-muted)] hover:text-[var(--waiter-ink)] disabled:opacity-50"
              >
                {mode === "place" ? "Skip" : "Remove"}
              </button>
            )}
            <Button
              className={cn("h-12 flex-1 rounded-xl", CTA_TEXT)}
              disabled={placing}
              onClick={() => submit(buildCustomer())}
            >
              {placing
                ? mode === "place"
                  ? "Placing…"
                  : "Saving…"
                : mode === "place"
                  ? "Place order"
                  : "Save customer"}
            </Button>
          </div>
          <p className="mt-2 text-center text-[10px] text-[var(--waiter-muted)]">
            {mode === "place"
              ? "Skip places the order without customer details."
              : initialCustomer
                ? "Remove unlinks the customer from this order."
                : "Search to link a guest, or type a name to create one."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
