"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

export type MenuFilters = {
  diet: "veg" | "nonveg" | null
  popular: boolean
  offers: boolean
  available: boolean
}

export const DEFAULT_MENU_FILTERS: MenuFilters = {
  diet: null,
  popular: false,
  offers: false,
  available: false,
}

export function countActiveFilters(filters: MenuFilters): number {
  return (
    (filters.diet ? 1 : 0) +
    (filters.popular ? 1 : 0) +
    (filters.offers ? 1 : 0) +
    (filters.available ? 1 : 0)
  )
}

function ToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string
  checked: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-card px-3.5 py-2.5 text-left"
    >
      <span className="text-[14px] font-medium text-[var(--foreground)]">
        {label}
      </span>
      <span
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full transition-colors",
          checked ? "bg-[var(--brand)]" : "bg-[var(--border)]"
        )}
        aria-hidden
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition-all",
            checked ? "left-[18px]" : "left-0.5"
          )}
        />
      </span>
    </button>
  )
}

/** Filters bottom sheet for the menu (spec §34). */
export function FilterSheet({
  open,
  onOpenChange,
  filters,
  onChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: MenuFilters
  onChange: (next: MenuFilters) => void
}) {
  const [draft, setDraft] = React.useState<MenuFilters>(filters)
  const [wasOpen, setWasOpen] = React.useState(open)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDraft(filters)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="store8-scope flex max-h-[88dvh] flex-col gap-0 rounded-t-[24px] border-t-0 p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <SheetHeader className="border-b border-[var(--store8-border-soft)] px-5 pt-5 pb-4 text-left">
          <SheetTitle className="text-[18px] leading-6 font-bold text-[var(--foreground)]">
            Filters
          </SheetTitle>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="space-y-2">
            <span className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
              Diet
            </span>
            <div className="flex gap-2">
              {(
                [
                  { id: null, label: "All" },
                  { id: "veg", label: "Veg" },
                  { id: "nonveg", label: "Non-Veg" },
                ] as const
              ).map((option) => (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={draft.diet === option.id}
                  onClick={() => setDraft({ ...draft, diet: option.id })}
                  className={cn(
                    "h-10 flex-1 rounded-[10px] border text-[13px] font-medium transition-colors",
                    draft.diet === option.id
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-[var(--border)] bg-card text-[var(--store8-text-secondary)]"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
              Show
            </span>
            <ToggleRow
              label="Popular items"
              checked={draft.popular}
              onToggle={() => setDraft({ ...draft, popular: !draft.popular })}
            />
            <ToggleRow
              label="Items on offer"
              checked={draft.offers}
              onToggle={() => setDraft({ ...draft, offers: !draft.offers })}
            />
            <ToggleRow
              label="Available now"
              checked={draft.available}
              onToggle={() =>
                setDraft({ ...draft, available: !draft.available })
              }
            />
          </div>
        </div>

        <div className="flex gap-2.5 border-t border-[var(--store8-border-soft)] px-5 py-4">
          <Button
            variant="outline"
            className="h-12 flex-1 rounded-[12px] text-[15px] font-semibold"
            onClick={() => {
              setDraft(DEFAULT_MENU_FILTERS)
              onChange(DEFAULT_MENU_FILTERS)
              onOpenChange(false)
            }}
          >
            Reset
          </Button>
          <Button
            className="h-12 flex-1 rounded-[12px] text-[15px] font-semibold"
            onClick={() => {
              onChange(draft)
              onOpenChange(false)
            }}
          >
            Apply
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
