"use client"

import * as React from "react"
import { Minus, Plus } from "lucide-react"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { DietMark, RatingChip } from "../common/ui"
import { formatMoney } from "@/lib/storefront/format"
import { MAX_LINE_QUANTITY } from "@/lib/storefront/pricing"

export type CustomizerValue = {
  variantId?: string
  addonIds: string[]
  quantity: number
  notes: string
}

export function defaultCustomizerValue(
  item: StorefrontMenuItem
): CustomizerValue {
  return {
    variantId: item.variants[0]?.id,
    addonIds: [],
    quantity: 1,
    notes: "",
  }
}

function ChoiceRow({
  checked,
  name,
  label,
  delta,
  type,
  onSelect,
}: {
  checked: boolean
  name: string
  label: string
  delta: number
  type: "radio" | "checkbox"
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold transition-colors",
        checked
          ? "border-[#fc8019]/60 bg-[#fff1e6]/60 text-[var(--store-ink)]"
          : "border-[var(--store-divider)] bg-card text-[var(--store-ink)]"
      )}
    >
      <span className="inline-flex items-center gap-2.5">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={onSelect}
          className="size-4 accent-[#fc8019]"
        />
        {label}
      </span>
      <span className="shrink-0 text-[12px] font-bold text-[var(--store-muted)] tabular-nums">
        {delta === 0 ? "Free" : `+${formatMoney(delta)}`}
      </span>
    </label>
  )
}

/** Variant / add-on / quantity / notes editor shared by sheet and page. */
export function DishCustomizer({
  item,
  value,
  onChange,
}: {
  item: StorefrontMenuItem
  value: CustomizerValue
  onChange: (next: CustomizerValue) => void
}) {
  function toggleAddon(addonId: string) {
    onChange({
      ...value,
      addonIds: value.addonIds.includes(addonId)
        ? value.addonIds.filter((id) => id !== addonId)
        : [...value.addonIds, addonId],
    })
  }

  return (
    <div className="space-y-5">
      {item.allergens.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
            Allergens
          </span>
          {item.allergens.map((allergen) => (
            <span
              key={allergen}
              className="rounded-full border border-[var(--store-divider)] bg-card px-2 py-0.5 text-[10px] font-semibold text-[var(--store-muted)] capitalize"
            >
              {allergen}
            </span>
          ))}
        </div>
      )}

      {item.variants.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
            Choose size
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {item.variants.map((variant) => (
              <ChoiceRow
                key={variant.id}
                type="radio"
                name={`variant-${item.id}`}
                checked={value.variantId === variant.id}
                onSelect={() => onChange({ ...value, variantId: variant.id })}
                label={variant.name}
                delta={variant.priceDelta}
              />
            ))}
          </div>
        </fieldset>
      )}

      {item.addons.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
            Add-ons
          </legend>
          <div className="grid gap-2">
            {item.addons.map((addon) => (
              <ChoiceRow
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

      <label className="block text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
        Special instructions
        <textarea
          value={value.notes}
          onChange={(e) => onChange({ ...value, notes: e.target.value })}
          maxLength={200}
          rows={2}
          placeholder="Cooking preference, allergy, substitution…"
          className="mt-1 block w-full resize-none rounded-xl border border-[var(--store-divider)] bg-[var(--store-surface)] p-3 text-base tracking-normal normal-case outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019]"
        />
      </label>

      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
          Quantity
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Fewer"
            disabled={value.quantity <= 1}
            onClick={() =>
              onChange({ ...value, quantity: Math.max(1, value.quantity - 1) })
            }
            className="grid size-11 place-items-center rounded-xl border border-[var(--store-divider)] text-[var(--store-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019] disabled:opacity-40"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center text-[16px] font-extrabold tabular-nums">
            {value.quantity}
          </span>
          <button
            type="button"
            aria-label="More"
            disabled={value.quantity >= MAX_LINE_QUANTITY}
            onClick={() =>
              onChange({
                ...value,
                quantity: Math.min(MAX_LINE_QUANTITY, value.quantity + 1),
              })
            }
            className="grid size-11 place-items-center rounded-xl border border-[var(--store-divider)] text-[var(--store-muted)] transition-colors hover:border-[#fc8019] hover:text-[#fc8019] disabled:opacity-40"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

/** Compact item header used in the sheet and the dish page. */
export function DishMeta({
  item,
  className,
}: {
  item: StorefrontMenuItem
  className?: string
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <DietMark diet={item.diet} withLabel />
        <RatingChip score={item.rating} count={item.ratingCount} />
        <span className="text-[11px] text-[var(--store-muted)]">
          {item.prepMinutes} min
        </span>
      </div>
      <p className="text-[13px] leading-relaxed text-[var(--store-muted)]">
        {item.description}
      </p>
      {item.ingredients.length > 0 && (
        <p className="text-[12px] text-[var(--store-muted)]">
          <span className="font-bold">Ingredients:</span>{" "}
          {item.ingredients.join(", ")}
        </p>
      )}
    </div>
  )
}
