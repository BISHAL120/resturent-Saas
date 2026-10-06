"use client"

import * as React from "react"
import { Minus, Plus } from "lucide-react"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { formatMoney } from "@/lib/storefront/format"
import { MAX_LINE_QUANTITY } from "@/lib/storefront/pricing"
import { cn } from "@/lib/utils"

export type OptionsValue = {
  variantId?: string
  addonIds: string[]
  quantity: number
  notes: string
}

export function defaultOptionsValue(item: StorefrontMenuItem): OptionsValue {
  return {
    variantId: item.variants[0]?.id,
    addonIds: [],
    quantity: 1,
    notes: "",
  }
}

function SelectionRow({
  type,
  name,
  checked,
  label,
  delta,
  onSelect,
}: {
  type: "radio" | "checkbox"
  name: string
  checked: boolean
  label: string
  delta: number
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        "flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-[12px] border px-3.5 py-2.5 transition-colors",
        checked
          ? "border-[var(--brand)] bg-[var(--brand-soft)]"
          : "border-[var(--border)] bg-card"
      )}
    >
      <span className="inline-flex items-center gap-3 text-[14px] font-medium text-[var(--foreground)]">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={onSelect}
          className="size-4 accent-[var(--brand)]"
        />
        {label}
      </span>
      <span className="shrink-0 text-[13px] font-semibold text-[var(--store8-text-secondary)] tabular-nums">
        {delta === 0 ? "Free" : `+${formatMoney(delta)}`}
      </span>
    </label>
  )
}

/** Size / extras / quantity / notes — shared by the sheet and food page. */
export function OptionsForm({
  item,
  value,
  onChange,
}: {
  item: StorefrontMenuItem
  value: OptionsValue
  onChange: (update: (prev: OptionsValue) => OptionsValue) => void
}) {
  function toggleAddon(addonId: string) {
    onChange((prev) => ({
      ...prev,
      addonIds: prev.addonIds.includes(addonId)
        ? prev.addonIds.filter((id) => id !== addonId)
        : [...prev.addonIds, addonId],
    }))
  }

  return (
    <div className="space-y-6">
      {item.variants.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[14px] font-semibold text-[var(--foreground)]">
            Choose Size
          </legend>
          <div className="grid gap-2">
            {item.variants.map((variant) => (
              <SelectionRow
                key={variant.id}
                type="radio"
                name={`variant-${item.id}`}
                checked={value.variantId === variant.id}
                onSelect={() =>
                  onChange((prev) => ({ ...prev, variantId: variant.id }))
                }
                label={variant.name}
                delta={variant.priceDelta}
              />
            ))}
          </div>
        </fieldset>
      )}

      {item.addons.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[14px] font-semibold text-[var(--foreground)]">
            Add Extras
          </legend>
          <div className="grid gap-2">
            {item.addons.map((addon) => (
              <SelectionRow
                key={addon.id}
                type="checkbox"
                name={`addon-${item.id}-${addon.id}`}
                checked={value.addonIds.includes(addon.id)}
                onSelect={() => toggleAddon(addon.id)}
                label={addon.name}
                delta={addon.priceDelta}
              />
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-[14px] font-semibold text-[var(--foreground)]">
          Quantity
        </span>
        <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)]">
          <button
            type="button"
            aria-label="Fewer"
            disabled={value.quantity <= 1}
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                quantity: Math.max(1, prev.quantity - 1),
              }))
            }
            className="grid size-11 place-items-center rounded-full text-[var(--store8-text-secondary)] transition-transform active:scale-[0.95] disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <span className="w-6 text-center text-[15px] font-bold tabular-nums">
            {value.quantity}
          </span>
          <button
            type="button"
            aria-label="More"
            disabled={value.quantity >= MAX_LINE_QUANTITY}
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                quantity: Math.min(MAX_LINE_QUANTITY, prev.quantity + 1),
              }))
            }
            className="grid size-11 place-items-center rounded-full text-[var(--store8-text-secondary)] transition-transform active:scale-[0.95] disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <label className="block">
        <span className="text-[14px] font-semibold text-[var(--foreground)]">
          Special Instructions
        </span>
        <textarea
          value={value.notes}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, notes: e.target.value }))
          }
          maxLength={200}
          rows={2}
          placeholder="Cooking preference, allergy, substitution…"
          className="mt-1.5 block w-full resize-none rounded-[12px] bg-[var(--store8-surface)] p-3.5 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[15px]"
        />
      </label>
    </div>
  )
}
