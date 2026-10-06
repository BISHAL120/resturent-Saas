"use client"

/**
 * Global "Call waiter" affordance — floating button + bottom sheet.
 * Requests land in the staff service-request store, so they appear on the
 * waiter app's Requests board (which polls the same mock queue).
 */
import * as React from "react"
import { usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  ConciergeBell,
  Droplets,
  LifeBuoy,
  ReceiptText,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react"
import { toast } from "sonner"

import {
  createServiceRequest,
  type ServiceRequest,
} from "@/components/dashboard/queries/service-requests"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { qkeys } from "@/lib/api/client"
import { cn } from "@/lib/utils"

import {
  useCartCount,
  useTableContext,
  setTableLabel,
} from "../lib/storefront-state"

type CallOption = {
  id: string
  label: string
  icon: React.ReactNode
  type: ServiceRequest["type"]
  priority: ServiceRequest["priority"]
  note?: string
}

const OPTIONS: CallOption[] = [
  {
    id: "waiter",
    label: "Need waiter",
    icon: <ConciergeBell className="size-5" />,
    type: "help",
    priority: "high",
  },
  {
    id: "water",
    label: "Water",
    icon: <Droplets className="size-5" />,
    type: "water",
    priority: "normal",
  },
  {
    id: "bill",
    label: "Bill",
    icon: <ReceiptText className="size-5" />,
    type: "bill",
    priority: "high",
  },
  {
    id: "cutlery",
    label: "Cutlery",
    icon: <UtensilsCrossed className="size-5" />,
    type: "cutlery",
    priority: "normal",
  },
  {
    id: "cleaning",
    label: "Cleaning",
    icon: <Sparkles className="size-5" />,
    type: "custom",
    priority: "normal",
    note: "Table needs cleaning",
  },
  {
    id: "assist",
    label: "Assistance",
    icon: <LifeBuoy className="size-5" />,
    type: "help",
    priority: "normal",
  },
]

export function CallWaiter() {
  const pathname = usePathname() ?? ""
  const cartCount = useCartCount()
  const [open, setOpen] = React.useState(false)

  if (
    pathname.startsWith("/store-7/checkout") ||
    pathname.startsWith("/store-7/cart")
  ) {
    return null
  }

  const lifted = cartCount > 0

  return (
    <>
      <button
        type="button"
        aria-label="Call waiter"
        onClick={() => setOpen(true)}
        className={cn(
          "fixed right-3 z-40 grid size-12 place-items-center rounded-full bg-[var(--store-ink)] text-black shadow-[0_10px_24px_-8px_rgba(2,6,12,0.5)] transition-transform active:scale-95",
          lifted
            ? "bottom-[calc(9.25rem+env(safe-area-inset-bottom))]"
            : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
        )}
      >
        <ConciergeBell className="size-8 mb-1.5" aria-hidden />
      </button>
      <CallWaiterSheet open={open} onOpenChange={setOpen} />
    </>
  )
}

function CallWaiterSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const table = useTableContext()
  const qc = useQueryClient()
  const [tableInput, setTableInput] = React.useState("")
  const [note, setNote] = React.useState("")
  const [error, setError] = React.useState("")

  function send(option: CallOption) {
    const trimmed = tableInput
      .trim()
      .replace(/[^0-9a-zA-Z-]/g, "")
      .slice(0, 6)
    const label = table.tableLabel ?? (trimmed ? `Table ${trimmed}` : null)
    if (!label) {
      setError("Enter your table number so staff can find you.")
      return
    }
    if (!table.tableLabel && label) setTableLabel(label)

    createServiceRequest({
      tableLabel: label,
      type: option.type,
      priority: option.priority,
      notes:
        option.note ??
        (note.trim() ? `${option.label}: ${note.trim()}` : undefined),
    })
    qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    toast.success(`${option.label} · ${label} — waiter notified`)
    setNote("")
    setError("")
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-3xl border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store-divider)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] font-extrabold tracking-tight text-[var(--store-ink)]">
            Call waiter
          </SheetTitle>
          <SheetDescription className="text-[12px] text-[var(--store-muted)]">
            {table.tableLabel
              ? `${table.tableLabel} · a staff member will be with you shortly.`
              : "Tell us your table and tap what you need."}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!table.tableLabel && (
            <label className="block text-[12px] font-bold text-[var(--store-ink)]">
              Table number
              <input
                value={tableInput}
                onChange={(e) => {
                  setTableInput(e.target.value)
                  setError("")
                }}
                inputMode="numeric"
                placeholder="e.g. 12"
                className="mt-1 block h-12 w-full rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => send(option)}
                className="flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[var(--store-divider)] bg-card p-3 text-[12px] font-bold text-[var(--store-ink)] transition-colors hover:border-[#fc8019]/60 active:scale-[0.98]"
              >
                <span className="grid size-10 place-items-center rounded-full bg-[#fff1e6] text-[#e06d0c]">
                  {option.icon}
                </span>
                {option.label}
              </button>
            ))}
          </div>

          <label className="block text-[12px] font-bold text-[var(--store-ink)]">
            Add a note{" "}
            <span className="font-semibold text-[var(--store-muted)]">
              (optional)
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="Anything else the staff should know?"
              className="mt-1 block w-full resize-none rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="text-[12px] font-semibold text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <div className="border-t border-[var(--store-divider)] px-5 py-3">
          <Button
            variant="outline"
            className="h-11 w-full rounded-xl text-[12px] font-extrabold tracking-[0.08em] uppercase"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
