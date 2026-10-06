"use client"

import * as React from "react"
import { MapPin } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { StorefrontAddress } from "@/lib/mock-data/storefront"
import { addAddress, updateAddress } from "@/lib/storefront/state"
import { cn } from "@/lib/utils"

type Draft = {
  label: StorefrontAddress["label"]
  line1: string
  area: string
  city: string
  instructions: string
}

const EMPTY: Draft = {
  label: "Home",
  line1: "",
  area: "",
  city: "Dhaka",
  instructions: "",
}

const LABELS: StorefrontAddress["label"][] = ["Home", "Work", "Other"]

/** Add / edit a delivery address (bottom sheet, spec §34). */
export function AddressSheet({
  open,
  onOpenChange,
  address,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  address?: StorefrontAddress | null
  onSaved?: (saved: StorefrontAddress) => void
}) {
  const [draft, setDraft] = React.useState<Draft>(EMPTY)
  const [error, setError] = React.useState("")
  const [wasOpen, setWasOpen] = React.useState(open)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setDraft(
        address
          ? {
              label: address.label,
              line1: address.line1,
              area: address.area,
              city: address.city,
              instructions: address.instructions ?? "",
            }
          : EMPTY
      )
      setError("")
    }
  }

  function save() {
    const payload = {
      label: draft.label,
      line1: draft.line1.trim(),
      area: draft.area.trim(),
      city: draft.city.trim(),
      instructions: draft.instructions.trim() || undefined,
    }
    if (!payload.line1 || !payload.area || !payload.city) {
      setError("Address line, area and city are required.")
      return
    }
    if (address) {
      updateAddress(address.id, payload)
      onSaved?.({ id: address.id, ...payload })
      toast.success("Address updated")
    } else {
      const created = addAddress(payload)
      onSaved?.(created)
      toast.success("Address saved")
    }
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-[18px] leading-6 font-bold text-[var(--foreground)]">
            <MapPin className="size-5 text-[var(--brand)]" aria-hidden />
            {address ? "Edit address" : "Add delivery address"}
          </SheetTitle>
          <SheetDescription className="text-[13px] text-[var(--store8-text-secondary)]">
            We only use this to bring your order to the right door.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-2">
            <span className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
              Label
            </span>
            <div className="flex gap-2">
              {LABELS.map((label) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={draft.label === label}
                  onClick={() => setDraft({ ...draft, label })}
                  className={cn(
                    "h-10 flex-1 rounded-[10px] border text-[13px] font-medium transition-colors",
                    draft.label === label
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--border)] bg-card text-[var(--store8-text-secondary)]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Field
            label="Address line"
            value={draft.line1}
            onChange={(value) => setDraft({ ...draft, line1: value })}
            placeholder="House, road, flat"
          />
          <Field
            label="Area"
            value={draft.area}
            onChange={(value) => setDraft({ ...draft, area: value })}
            placeholder="Dhanmondi"
          />
          <Field
            label="City"
            value={draft.city}
            onChange={(value) => setDraft({ ...draft, city: value })}
            placeholder="Dhaka"
          />
          <label className="block text-[13px] font-medium text-[var(--foreground)]">
            Delivery instructions{" "}
            <span className="text-[var(--store8-text-muted)]">(optional)</span>
            <textarea
              value={draft.instructions}
              onChange={(event) =>
                setDraft({ ...draft, instructions: event.target.value })
              }
              rows={2}
              maxLength={200}
              placeholder="Gate code, landmark, call on arrival…"
              className="mt-1 block w-full resize-none rounded-[12px] bg-[var(--store8-surface)] p-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="text-[12px] font-medium text-destructive"
            >
              {error}
            </p>
          )}
        </div>

        <div className="border-t border-[var(--store8-border-soft)] px-5 py-4">
          <Button
            className="h-12 w-full rounded-[12px] text-[15px] font-semibold"
            onClick={save}
          >
            {address ? "Save changes" : "Save address"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <label className="block text-[13px] font-medium text-[var(--foreground)]">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-1 block h-12 w-full rounded-[12px] bg-[var(--store8-surface)] px-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
      />
    </label>
  )
}
