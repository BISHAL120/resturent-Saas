"use client"

import * as React from "react"
import { Minus, Plus, Search } from "lucide-react"

import {
  useMenuItems,
  type MenuItem,
} from "@/components/dashboard/queries/menu"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { mockCategories } from "@/lib/mock-data"
import { modifiersForCategory, type DishModifier } from "@/lib/mock-data/waiter"
import { cn } from "@/lib/utils"

import { CTA_TEXT, ChipButton, DietMark, DishThumb, RatingChip } from "./ui"
import { formatMoneyExact } from "./format"
import type { NewTicketLine } from "./queries/ticket"

const CATEGORY_NAMES = new Map(
  mockCategories.map((c) => [c.id, c.name] as const)
)

/**
 * Swiggy-style menu dialog: search pill, category rail, dish rows with a
 * green ADD button that morphs into a stepper. Built on the shadcn Dialog
 * so it centers itself on every screen size.
 */
export function MenuPicker({
  open,
  onOpenChange,
  title,
  adding,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  adding: boolean
  onAdd: (lines: NewTicketLine[]) => Promise<unknown>
}) {
  const items = useMenuItems({ limit: 100 })
  const [search, setSearch] = React.useState("")
  const [categoryId, setCategoryId] = React.useState<string | null>(null)
  const [cart, setCart] = React.useState<Record<string, number>>({})
  const [customizations, setCustomizations] = React.useState<
    Record<string, { notes: string; modifiers: DishModifier[] }>
  >({})
  const [submitting, setSubmitting] = React.useState(false)

  const rows = React.useMemo(() => items.data?.items ?? [], [items.data])

  const categories = React.useMemo(() => {
    const ids = Array.from(new Set(rows.map((r) => r.categoryId)))
    return ids.map((id) => ({ id, name: CATEGORY_NAMES.get(id) ?? "Menu" }))
  }, [rows])

  const filtered = React.useMemo(() => {
    let out = rows
    if (categoryId) out = out.filter((r) => r.categoryId === categoryId)
    const q = search.trim().toLowerCase()
    if (q) {
      out = out.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.description ?? "").toLowerCase().includes(q)
      )
    }
    return out
  }, [rows, categoryId, search])

  const cartLines = React.useMemo(() => {
    const byId = new Map(rows.map((r) => [r.id, r]))
    return Object.entries(cart)
      .map(([id, quantity]) => ({ item: byId.get(id), quantity }))
      .filter(
        (x): x is { item: MenuItem; quantity: number } =>
          !!x.item && x.quantity > 0
      )
  }, [cart, rows])

  const cartCount = cartLines.reduce((sum, l) => sum + l.quantity, 0)
  const cartTotal = cartLines.reduce(
    (sum, l) =>
      sum +
      (l.item.basePrice +
        (customizations[l.item.id]?.modifiers ?? []).reduce(
          (n, m) => n + m.priceDelta,
          0
        )) *
        l.quantity,
    0
  )

  function customize(
    id: string,
    patch: Partial<{ notes: string; modifiers: DishModifier[] }>
  ) {
    setCustomizations((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { notes: "", modifiers: [] }), ...patch },
    }))
  }

  function bump(id: string, delta: number) {
    setCart((prev) => {
      const next = { ...prev }
      const value = (next[id] ?? 0) + delta
      if (value <= 0) delete next[id]
      else next[id] = value
      return next
    })
  }

  async function handleAdd() {
    if (cartLines.length === 0) return
    setSubmitting(true)
    try {
      await onAdd(
        cartLines.map(({ item, quantity }) => ({
          name: item.name,
          quantity,
          unitPrice: item.basePrice,
          station: item.station,
          notes: customizations[item.id]?.notes,
          modifiers: customizations[item.id]?.modifiers,
        }))
      )
      setCart({})
      setCustomizations({})
      onOpenChange(false)
    } catch {
      // The caller surfaces the error toast; keep the dialog open.
    } finally {
      setSubmitting(false)
    }
  }

  const busy = adding || submitting

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setCart({})
          setCustomizations({})
          setSearch("")
          setCategoryId(null)
        }
        onOpenChange(next)
      }}
    >
      <DialogContent
        className={cn(
          // `sm:max-w-*` so phones keep the dialog's built-in side insets.
          "waiter-scope flex max-h-[85dvh] w-full flex-col gap-0 overflow-hidden rounded-[20px] p-0 sm:max-w-2xl"
        )}
      >
        <DialogHeader className="border-b border-[var(--waiter-divider)] pt-4 pr-12 pb-3 pl-5 text-left">
          <DialogTitle className="text-[18px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
            Add items
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[var(--waiter-muted)]">
            {title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 border-b border-[var(--waiter-divider)] px-5 py-3">
          <div className="relative">
            <Search
              className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#fc8019]"
              aria-hidden
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes"
              className="h-11 w-full rounded-[14px] bg-[var(--waiter-surface)] pr-4 pl-10 text-base text-[var(--waiter-ink)] outline-none placeholder:text-[var(--waiter-muted)] focus-visible:ring-1 focus-visible:ring-[#fc8019] sm:text-sm"
            />
          </div>
          <div className="-mx-1 no-scrollbar flex gap-1.5 overflow-x-auto px-1">
            <ChipButton
              active={categoryId === null}
              onClick={() => setCategoryId(null)}
            >
              All
            </ChipButton>
            {categories.map((c) => (
              <ChipButton
                key={c.id}
                active={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
              >
                {c.name}
              </ChipButton>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-1">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-[12px] text-[var(--waiter-muted)]">
              No dishes match.
            </p>
          ) : (
            <ul>
              {filtered.map((item) => {
                const qty = cart[item.id] ?? 0
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-3 border-b border-dashed border-[var(--waiter-divider)] py-4 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => bump(item.id, 1)}
                      className="min-w-0 flex-1 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-[#fc8019] focus-visible:outline-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <DietMark diet={item.diet} />
                        <span className="truncate text-[15px] font-bold text-[var(--waiter-ink)]">
                          {item.name}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="text-[14px] font-semibold text-[var(--waiter-ink)] tabular-nums">
                          {formatMoneyExact(item.basePrice)}
                        </span>
                        {item.rating != null && item.rating >= 4 && (
                          <RatingChip score={item.rating} />
                        )}
                      </div>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-[12px] text-[var(--waiter-muted)]">
                          {item.description}
                        </p>
                      )}
                    </button>

                    <div className="relative mb-3 shrink-0">
                      <DishThumb
                        src={item.imageUrl}
                        alt={item.name}
                        size={104}
                        className="rounded-2xl"
                      />

                      {qty > 0 ? (
                        <div className="absolute -bottom-3 left-1/2 flex h-8 w-[96px] -translate-x-1/2 items-center justify-between rounded-[10px] border border-[#48c479] bg-card px-1 shadow-[rgba(0,0,0,0.25)_0_4px_12px]">
                          <button
                            type="button"
                            aria-label={`Remove one ${item.name}`}
                            onClick={() => bump(item.id, -1)}
                            className="grid size-7 place-items-center rounded-md text-[#48c479] transition-colors hover:bg-[#48c479]/10"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="text-[12px] font-extrabold text-[#48c479] tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add one ${item.name}`}
                            onClick={() => bump(item.id, 1)}
                            className="grid size-7 place-items-center rounded-md text-[#48c479] transition-colors hover:bg-[#48c479]/10"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Add ${item.name}`}
                          onClick={() => bump(item.id, 1)}
                          className="absolute -bottom-3 left-1/2 h-8 w-[96px] -translate-x-1/2 rounded-[10px] border border-[#48c479] bg-card text-[12px] font-extrabold tracking-[0.08em] text-[#48c479] uppercase shadow-[rgba(0,0,0,0.25)_0_4px_12px] transition-colors hover:bg-[#48c479]/10"
                        >
                          Add
                        </button>
                      )}
                    </div>
                    {qty > 0 && (
                      <fieldset
                        disabled={busy}
                        className="w-full space-y-2 rounded-xl bg-[var(--waiter-surface)] p-3"
                      >
                        <legend className="sr-only">
                          Customize {item.name}
                        </legend>
                        <p className="text-[11px] font-bold text-[var(--waiter-ink)]">
                          Customize · applies to all {qty} portions
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                          {modifiersForCategory(item.categoryId).map(
                            (modifier) => (
                              <label
                                key={modifier.name}
                                className="flex items-center gap-2 text-[12px] text-[var(--waiter-ink)]"
                              >
                                <input
                                  type="checkbox"
                                  className="size-4 accent-[#fc8019]"
                                  checked={(
                                    customizations[item.id]?.modifiers ?? []
                                  ).some((m) => m.name === modifier.name)}
                                  onChange={(e) =>
                                    customize(item.id, {
                                      modifiers: e.target.checked
                                        ? [
                                            ...(customizations[item.id]
                                              ?.modifiers ?? []),
                                            modifier,
                                          ]
                                        : (
                                            customizations[item.id]
                                              ?.modifiers ?? []
                                          ).filter(
                                            (m) => m.name !== modifier.name
                                          ),
                                    })
                                  }
                                />
                                {modifier.name}{" "}
                                {modifier.priceDelta > 0
                                  ? `+${formatMoneyExact(modifier.priceDelta)}`
                                  : ""}
                              </label>
                            )
                          )}
                        </div>
                        <label className="block text-[11px] font-semibold text-[var(--waiter-muted)]">
                          Dish notes
                          <textarea
                            value={customizations[item.id]?.notes ?? ""}
                            onChange={(e) =>
                              customize(item.id, { notes: e.target.value })
                            }
                            maxLength={250}
                            rows={2}
                            placeholder="Cooking preference, allergy, substitution…"
                            className="mt-1 block w-full resize-none rounded-lg border border-[var(--waiter-divider)] bg-card p-2 text-base text-[var(--waiter-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
                          />
                        </label>
                      </fieldset>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[var(--waiter-divider)] p-4">
          <Button
            className={cn("h-12 w-full rounded-xl", CTA_TEXT)}
            disabled={cartCount === 0 || busy}
            onClick={handleAdd}
          >
            {busy
              ? "Adding…"
              : cartCount === 0
                ? "Add items"
                : `Add ${cartCount} item${cartCount === 1 ? "" : "s"} · ${formatMoneyExact(cartTotal)} + tax`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
