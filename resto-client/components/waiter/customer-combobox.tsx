"use client"

import * as React from "react"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

import { useCustomerSearch, type WaiterCustomer } from "./queries/customers"
import { InitialAvatar } from "./ui"

/**
 * Customer search fields with a Google-style suggestion dropdown:
 * gradient-initial avatar left, name + phone right. Matches names and
 * phone digits; keyboard ↑/↓/Enter/Esc supported.
 */
export function CustomerCombobox({
  name,
  phone,
  selected,
  onNameChange,
  onPhoneChange,
  onSelect,
}: {
  name: string
  phone: string
  selected: WaiterCustomer | null
  onNameChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onSelect: (customer: WaiterCustomer | null) => void
}) {
  const [focusedField, setFocusedField] = React.useState<
    "name" | "phone" | null
  >(null)
  const [highlight, setHighlight] = React.useState(0)

  const term =
    focusedField === "name" ? name : focusedField === "phone" ? phone : ""
  const { results } = useCustomerSearch(term)

  const open =
    !selected && focusedField !== null && term.trim().length > 0 &&
    results.length > 0

  // Reset the highlighted option when the search term changes —
  // React's "adjust state during render" pattern, no effect needed.
  const [lastTerm, setLastTerm] = React.useState(term)
  if (lastTerm !== term) {
    setLastTerm(term)
    setHighlight(0)
  }

  function choose(customer: WaiterCustomer) {
    onSelect(customer)
    onNameChange(customer.displayName)
    onPhoneChange(customer.phone ?? "")
    setFocusedField(null)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setHighlight((h) => Math.min(h + 1, results.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === "Enter") {
      const customer = results[highlight]
      if (customer) {
        e.preventDefault()
        choose(customer)
      }
    } else if (e.key === "Escape") {
      setFocusedField(null)
    }
  }

  const activeId =
    open && results[highlight] ? `customer-option-${results[highlight].id}` : undefined

  const suggestions = (
    <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-[var(--waiter-divider)] bg-card shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
      <ul
        id="customer-suggestions"
        role="listbox"
        aria-label="Customer suggestions"
        className="max-h-64 overflow-y-auto py-1"
      >
        {results.map((c, i) => (
          <li
            key={c.id}
            id={`customer-option-${c.id}`}
            role="option"
            aria-selected={i === highlight}
          >
            <button
              type="button"
              // Keep the input focused so blur doesn't close before click.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
              onMouseEnter={() => setHighlight(i)}
              className={cn(
                "flex w-full items-center gap-3 px-3 py-2.5 text-left",
                i === highlight && "bg-[#fc8019]/10",
              )}
            >
              <InitialAvatar name={c.displayName} size={36} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold text-[var(--waiter-ink)]">
                  {c.displayName}
                </span>
                <span className="block truncate text-[12px] text-[var(--waiter-muted)]">
                  {c.phone ?? "No phone"}
                  {c.visitCount > 0
                    ? ` · ${c.visitCount} visits`
                    : " · New guest"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-[#48c479]/40 bg-[#48c479]/5 p-2.5">
        <InitialAvatar name={selected.displayName} size={36} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-bold text-[var(--waiter-ink)]">
            {selected.displayName}
          </div>
          <div className="truncate text-[12px] text-[var(--waiter-muted)]">
            {selected.phone ?? "No phone"}
            {selected.visitCount > 0
              ? ` · ${selected.visitCount} visits`
              : " · New guest"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onSelect(null)
            onNameChange("")
            onPhoneChange("")
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-bold tracking-[0.08em] text-[var(--waiter-muted)] uppercase transition-colors hover:text-[var(--waiter-ink)]"
        >
          <X className="size-3.5" aria-hidden />
          Change
        </button>
      </div>
    )
  }

  return (
    <div
      className="space-y-2.5"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setFocusedField(null)
        }
      }}
    >
      <div className="relative">
        <label
          htmlFor="customer-name"
          className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--waiter-muted)] uppercase"
        >
          Name
        </label>
        <input
          id="customer-name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onFocus={() => setFocusedField("name")}
          onKeyDown={handleKeyDown}
          placeholder="e.g. Priya Sharma"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? "customer-suggestions" : undefined}
          aria-autocomplete="list"
          aria-activedescendant={focusedField === "name" ? activeId : undefined}
          className="h-[52px] w-full rounded-xl bg-[var(--waiter-surface)] px-4 text-base text-[var(--waiter-ink)] outline-none placeholder:text-[var(--waiter-muted)] focus-visible:ring-1 focus-visible:ring-[#fc8019] sm:text-[15px]"
        />
        {focusedField === "name" && open && suggestions}
      </div>

      <div className="relative">
        <label
          htmlFor="customer-phone"
          className="mb-1 block text-[11px] font-semibold tracking-wide text-[var(--waiter-muted)] uppercase"
        >
          Phone
        </label>
        <input
          id="customer-phone"
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          onFocus={() => setFocusedField("phone")}
          onKeyDown={handleKeyDown}
          placeholder="e.g. 415 555 0177"
          inputMode="tel"
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? "customer-suggestions" : undefined}
          aria-autocomplete="list"
          aria-activedescendant={focusedField === "phone" ? activeId : undefined}
          className="h-[52px] w-full rounded-xl bg-[var(--waiter-surface)] px-4 text-base text-[var(--waiter-ink)] outline-none placeholder:text-[var(--waiter-muted)] focus-visible:ring-1 focus-visible:ring-[#fc8019] sm:text-[15px]"
        />
        {focusedField === "phone" && open && suggestions}
      </div>
    </div>
  )
}
