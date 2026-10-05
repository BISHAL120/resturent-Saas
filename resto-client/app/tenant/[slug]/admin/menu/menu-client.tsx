/**
 * Menu — categories left, items right.
 *
 * Left rail: derived from the items themselves (each item carries its
 * category). Right pane: filterable list of menu items with quick
 * availability toggle and "Open" deep link to item detail.
 *
 * Why derive categories client-side: `/api/categories` (list) is not
 * implemented, but every MenuItem carries a `category` payload, so
 * building the tree from items is straightforward and always in sync.
 */
"use client"

import * as React from "react"

import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import {
  useMenuItems,
  useToggleAvailability,
  type MenuItem,
} from "@/components/dashboard/queries/menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"

type CategoryRow = { id: string; name: string; count: number }

function uniqueCategories(items: MenuItem[]): CategoryRow[] {
  const map = new Map<string, CategoryRow>()
  for (const i of items) {
    const c = i.category
    if (!c) continue
    const existing = map.get(c.id)
    if (existing) existing.count++
    else map.set(c.id, { id: c.id, name: c.name, count: 1 })
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function formatMoney(minor: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(2)}`
  }
}

export function MenuClient() {
  const [selectedCategoryIdState, setSelectedCategoryId] = React.useState<
    string | null
  >(null)
  const [search, setSearch] = React.useState("")

  const items = useMenuItems({ limit: 100 })
  const toggle = useToggleAvailability()

  const categories = React.useMemo(
    () => uniqueCategories(items.data?.items ?? []),
    [items.data],
  )

  // Ignore a selection whose category no longer exists (e.g. all its items
  // were hidden) — derived rather than synced through an effect.
  const selectedCategoryId =
    selectedCategoryIdState &&
    categories.some((c) => c.id === selectedCategoryIdState)
      ? selectedCategoryIdState
      : null

  const filtered = React.useMemo(() => {
    const all = items.data?.items ?? []
    let out = all
    if (selectedCategoryId) {
      out = out.filter((i) => i.category?.id === selectedCategoryId)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      out = out.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q) ||
          (i.description ?? "").toLowerCase().includes(q),
      )
    }
    return out
  }, [items.data, selectedCategoryId, search])

  return (
    <div className="space-y-4">
      <PageHeader
        title="Menu"
        subtitle="Categories · items · availability."
        actions={
          <Button className="rounded-xl" disabled>
            + Add item
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
        {/* Left rail — categories */}
        <div className="rounded-2xl bg-card border border-border p-2 self-start sticky top-4">
          <div className="px-2 py-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
            Categories
          </div>
          <button
            type="button"
            onClick={() => setSelectedCategoryId(null)}
            className={cn(
              "w-full text-left px-3 h-8 rounded-xl text-[12px] font-medium flex items-center justify-between transition-colors",
              selectedCategoryId === null
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted text-foreground/80",
            )}
          >
            <span>All items</span>
            <span className="text-[10px] opacity-70">
              {items.data?.items.length ?? 0}
            </span>
          </button>
          <Separator className="my-1" />
          {categories.length === 0 ? (
            <div className="px-3 py-2 text-[11px] text-muted-foreground">
              No categories yet.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {categories.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(c.id)}
                    className={cn(
                      "w-full text-left px-3 h-8 rounded-xl text-[12px] font-medium flex items-center justify-between transition-colors",
                      selectedCategoryId === c.id
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted text-foreground/80",
                    )}
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="text-[10px] opacity-70">{c.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right pane — items */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Input
              placeholder="Search by name, SKU, description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl h-9"
            />
            <div className="text-[11px] text-muted-foreground tabular-nums">
              {filtered.length} of {items.data?.items.length ?? 0}
            </div>
          </div>

          {items.isLoading && filtered.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-card border border-border p-4 space-y-2"
                >
                  <div className="h-4 w-32 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-20 rounded bg-muted animate-pulse" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No items match"
              description={
                search.trim()
                  ? "Try a different search or clear the filter."
                  : "Add menu items from the admin tools."
              }
            />
          ) : (
            <ul className="space-y-2">
              {filtered.map((i) => (
                <ItemRow
                  key={i.id}
                  item={i}
                  onToggle={(next) =>
                    toggle.mutate(
                      { itemId: i.id, isSoldOut: next },
                      {
                        onError: (e) =>
                          toast.error((e as Error).message),
                      },
                    )
                  }
                  pending={toggle.isPending}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function ItemRow({
  item,
  onToggle,
  pending,
}: {
  item: MenuItem
  onToggle: (next: boolean) => void
  pending: boolean
}) {
  const price =
    item.prices.find((p) => p.channel === "dine_in")?.amount ?? item.basePrice
  const currency =
    item.prices.find((p) => p.channel === "dine_in")?.currency ?? "USD"

  return (
    <li className="rounded-2xl bg-card border border-border p-3 flex items-center gap-3">
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt=""
          className="size-12 rounded-xl object-cover bg-muted"
        />
      ) : (
        <div className="size-12 rounded-xl bg-muted grid place-items-center text-muted-foreground text-[10px] font-medium">
          {item.name.slice(0, 2).toUpperCase()}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="font-medium text-[13px] truncate">{item.name}</span>
          <span className="text-[11px] text-muted-foreground font-mono">
            {item.sku}
          </span>
          {item.isFeatured && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
              Featured
            </span>
          )}
          {item.isPopular && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-200">
              Popular
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
          <span>{item.category?.name ?? "—"}</span>
          <span>·</span>
          <span className="capitalize">{item.station}</span>
          <span>·</span>
          <span>{item.prepMinutes}m prep</span>
          <span>·</span>
          <span className="font-medium text-foreground tabular-nums">
            {formatMoney(price, currency)}
          </span>
          {item.visibility !== "visible" && (
            <>
              <span>·</span>
              <span className="text-amber-700 dark:text-amber-300">
                {item.visibility}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Availability toggle */}
      <div className="inline-flex items-center gap-2 text-[11px] select-none">
        <button
          type="button"
          disabled={pending}
          onClick={() => onToggle(!item.isSoldOut)}
          className={cn(
            "font-medium tabular-nums cursor-pointer disabled:cursor-not-allowed",
            item.isSoldOut ? "text-rose-600" : "text-emerald-700 dark:text-emerald-300",
          )}
        >
          {item.isSoldOut ? "Sold out" : "Available"}
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={!item.isSoldOut}
          disabled={pending}
          onClick={() => onToggle(!item.isSoldOut)}
          className={cn(
            "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
            item.isSoldOut ? "bg-rose-300 dark:bg-rose-700" : "bg-emerald-400 dark:bg-emerald-600",
            pending && "opacity-50",
          )}
        >
          <span
            className={cn(
              "inline-block size-4 rounded-full bg-white shadow transition-transform",
              item.isSoldOut ? "translate-x-1" : "translate-x-4",
            )}
          />
        </button>
      </div>

      <Button asChild variant="ghost" size="sm" className="rounded-xl">
        <a href={`/admin/menu/items/${item.id}`}>Open →</a>
      </Button>
    </li>
  )
}
