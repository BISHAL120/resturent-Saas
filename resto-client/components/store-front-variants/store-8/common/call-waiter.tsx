"use client"

/**
 * Dine-in "Call waiter" affordance (spec §20): shown only while the guest
 * has dine-in context (table QR or dine-in selected at checkout). Requests
 * land in the shared staff service-request queue.
 */
import * as React from "react"
import { usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  Bell,
  Check,
  ConciergeBell,
  Droplets,
  MessageCircle,
  ReceiptText,
  Sparkles,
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
import {
  setTableLabel,
  useCartCount,
  useCheckoutDraft,
  useTableContext,
} from "@/lib/storefront/state"
import { cn } from "@/lib/utils"

import { FLOAT_SHADOW } from "./ui"

type CallOption = {
  id: string
  label: string
  description: string
  icon: React.ReactNode
  type: ServiceRequest["type"]
  priority: ServiceRequest["priority"]
  note?: string
}

const OPTIONS: CallOption[] = [
  {
    id: "waiter",
    label: "Call Waiter",
    description: "A staff member will come over",
    icon: <ConciergeBell className="size-5" />,
    type: "help",
    priority: "high",
  },
  {
    id: "water",
    label: "Need Water",
    description: "Bring a glass of water",
    icon: <Droplets className="size-5" />,
    type: "water",
    priority: "normal",
  },
  {
    id: "bill",
    label: "Request Bill",
    description: "Get ready to pay",
    icon: <ReceiptText className="size-5" />,
    type: "bill",
    priority: "high",
  },
  {
    id: "clean",
    label: "Clean Table",
    description: "Clear plates and wipe down",
    icon: <Sparkles className="size-5" />,
    type: "custom",
    priority: "normal",
    note: "Table needs cleaning",
  },
  {
    id: "other",
    label: "Other",
    description: "Anything else — just ask",
    icon: <MessageCircle className="size-5" />,
    type: "custom",
    priority: "normal",
  },
]

const COOLDOWN_MS = 30_000

export function CallWaiter() {
  const pathname = usePathname() ?? ""
  const cartCount = useCartCount()
  const table = useTableContext()
  const draft = useCheckoutDraft()
  const [open, setOpen] = React.useState(false)
  const [stage, setStage] = React.useState<"options" | "sent">("options")
  const [cooling, setCooling] = React.useState(false)

  React.useEffect(() => {
    if (!cooling) return
    const timer = window.setTimeout(() => setCooling(false), COOLDOWN_MS)
    return () => window.clearTimeout(timer)
  }, [cooling])

  React.useEffect(() => {
    if (stage !== "sent") return
    const timer = window.setTimeout(() => {
      setOpen(false)
      setStage("options")
    }, 1_400)
    return () => window.clearTimeout(timer)
  }, [stage])

  const dineIn = !!table.tableLabel || draft.mode === "dine_in"
  const hidden =
    !dineIn ||
    pathname.startsWith("/store-8/checkout") ||
    pathname.startsWith("/store-8/cart")

  if (hidden) return null

  // The food page owns its own "Add to Cart" bar, and the cart bar lifts
  // the FAB. Stay clear of both.
  const onFood = pathname.startsWith("/store-8/food")
  const lifted = cartCount > 0 || onFood

  return (
    <>
      <button
        type="button"
        aria-label={cooling ? "Waiter notified" : "Call waiter"}
        disabled={cooling}
        onClick={() => setOpen(true)}
        className={cn(
          "fixed right-4 z-40 grid size-14 place-items-center rounded-full text-white transition-transform active:scale-[0.95]",
          FLOAT_SHADOW,
          cooling ? "bg-[var(--store8-success)]" : "bg-[var(--foreground)]",
          lifted
            ? onFood
              ? "bottom-[calc(10.5rem+env(safe-area-inset-bottom))]"
              : "bottom-[calc(9.75rem+env(safe-area-inset-bottom))]"
            : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
        )}
      >
        {cooling ? (
          <Check className="size-6" aria-hidden />
        ) : (
          <Bell className="size-6" aria-hidden />
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {cooling ? "Waiter has been notified" : ""}
      </span>
      <CallWaiterSheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setStage("options")
        }}
        stage={stage}
        onSent={() => {
          setStage("sent")
          setCooling(true)
        }}
      />
    </>
  )
}

function CallWaiterSheet({
  open,
  onOpenChange,
  stage,
  onSent,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  stage: "options" | "sent"
  onSent: () => void
}) {
  const table = useTableContext()
  const qc = useQueryClient()
  const [tableInput, setTableInput] = React.useState("")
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
      notes: option.note,
    })
    qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    toast.success("✓ Waiter has been notified")
    setError("")
    onSent()
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        {stage === "sent" ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-[var(--store8-success)] text-white">
              <Check className="size-7" aria-hidden />
            </span>
            <p className="mt-1 text-[16px] font-semibold text-[var(--foreground)]">
              Waiter has been notified
            </p>
            <p className="text-[13px] text-[var(--store8-text-secondary)]">
              {table.tableLabel ?? "Your table"} · someone will be with you
              shortly.
            </p>
          </div>
        ) : (
          <>
            <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
              <SheetTitle className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
                How can we help?
              </SheetTitle>
              <SheetDescription className="text-[13px] text-[var(--store8-text-secondary)]">
                {table.tableLabel
                  ? `${table.tableLabel} · a staff member will be with you shortly.`
                  : "Tell us your table and what you need."}
              </SheetDescription>
            </SheetHeader>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {!table.tableLabel && (
                <label className="block text-[13px] font-medium text-[var(--foreground)]">
                  Table number
                  <input
                    value={tableInput}
                    onChange={(e) => {
                      setTableInput(e.target.value)
                      setError("")
                    }}
                    inputMode="numeric"
                    placeholder="e.g. 12"
                    className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                  />
                </label>
              )}

              <ul className="space-y-1.5">
                {OPTIONS.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      onClick={() => send(option)}
                      className="flex w-full items-center gap-3.5 rounded-[14px] border border-[var(--store8-border-soft)] bg-card p-3.5 text-left transition-colors active:bg-[var(--store8-surface)]"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--store8-surface)] text-[var(--foreground)]">
                        {option.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-[var(--foreground)]">
                          {option.label}
                        </span>
                        <span className="block text-[12px] text-[var(--store8-text-muted)]">
                          {option.description}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {error && (
                <p
                  role="alert"
                  className="text-[12px] font-medium text-destructive"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="border-t border-[var(--store8-border-soft)] px-5 py-3">
              <Button
                variant="outline"
                className="h-11 w-full rounded-[12px] text-[14px] font-semibold"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
