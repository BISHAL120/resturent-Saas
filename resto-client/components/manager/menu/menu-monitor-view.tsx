"use client"

/**
 * Menu monitor (plan §5.7 landing) — inspect the catalog, variants/station
 * mapping, channel visibility, pricing and availability. Read-only except
 * for a link into availability management; a permitted page visit must not
 * silently change the catalog.
 */
import * as React from "react"

import Link from "next/link"
import { CircleAlert, EyeOff, Utensils } from "lucide-react"

import {
  DataTable,
  type DataTableColumn,
} from "@/components/dashboard/data-table"
import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Button } from "@/components/ui/button"
import {
  useMenuItems,
  type MenuItem,
} from "@/components/dashboard/queries/menu"
import { usd } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import { useManagerCategories } from "../queries/manager"

export function MenuMonitorView() {
  const items = useMenuItems()
  const categories = useManagerCategories()
  const [categoryId, setCategoryId] = React.useState("all")
  const [search, setSearch] = React.useState("")

  const all = items.data?.items ?? []
  const filtered = all.filter((item) => {
    if (categoryId !== "all" && item.categoryId !== categoryId) return false
    if (search.trim()) {
      if (!item.name.toLowerCase().includes(search.trim().toLowerCase())) {
        return false
      }
    }
    return true
  })

  const soldOut = all.filter((item) => item.isSoldOut).length
  const hidden = all.filter((item) => item.visibility !== "visible").length

  const columns: DataTableColumn<MenuItem>[] = [
    {
      id: "name",
      header: "Item",
      cell: (item) => (
        <div>
          <div className="font-medium">{item.name}</div>
          <div className="text-[11px] text-muted-foreground">
            {item.category?.name ?? "Uncategorized"} · {item.sku}
          </div>
        </div>
      ),
      sortValue: (item) => item.name,
    },
    {
      id: "price",
      header: "Price",
      align: "right",
      cell: (item) => usd(item.basePrice),
      sortValue: (item) => item.basePrice,
    },
    {
      id: "station",
      header: "Station",
      cell: (item) => (
        <span className="text-muted-foreground capitalize">{item.station}</span>
      ),
      sortValue: (item) => item.station,
    },
    {
      id: "visibility",
      header: "Visibility",
      cell: (item) => (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium capitalize",
            item.visibility === "visible"
              ? "bg-muted text-muted-foreground"
              : "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200"
          )}
        >
          {item.visibility}
        </span>
      ),
      sortValue: (item) => item.visibility,
    },
    {
      id: "availability",
      header: "Availability",
      cell: (item) =>
        item.isSoldOut ? (
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">
            Sold out
          </span>
        ) : (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
            Available
          </span>
        ),
      sortValue: (item) => (item.isSoldOut ? 1 : 0),
    },
  ]

  return (
    <div className="space-y-4 pt-1">
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label="Catalog items"
          value={all.length}
          tone="mint"
          icon={<Utensils className="size-4" aria-hidden />}
          hint={`${categories.data?.length ?? 0} categories`}
        />
        <KpiCard
          label="Sold out"
          value={soldOut}
          tone={soldOut > 0 ? "rose" : "sage"}
          icon={<CircleAlert className="size-4" aria-hidden />}
          hint="Guest-visible as unavailable"
        />
        <KpiCard
          label="Not visible"
          value={hidden}
          tone="sky"
          icon={<EyeOff className="size-4" aria-hidden />}
          hint="Hidden or scheduled"
        />
        <KpiCard
          label="Available now"
          value={all.length - soldOut}
          tone="violet"
          icon={<CircleAlert className="size-4" aria-hidden />}
          hint="Orderable in both storefronts"
        />
      </section>

      <div className="flex justify-end">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-lg text-[12px]"
        >
          <Link href="/manager/menu/availability">
            Manage availability (reason + expiry)
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={categoryId === "all"}
          onClick={() => setCategoryId("all")}
          className={cn(
            "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
            categoryId === "all"
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          )}
        >
          All
        </button>
        {(categories.data ?? []).map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={categoryId === category.id}
            onClick={() => setCategoryId(category.id)}
            className={cn(
              "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
              categoryId === category.id
                ? "border-transparent bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {category.name}
          </button>
        ))}
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search dishes…"
          className="ml-auto h-9 w-full max-w-[240px] rounded-xl border border-border bg-card px-3 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowId={(item) => item.id}
        loading={items.isLoading}
        defaultSort={{ id: "name", dir: "asc" }}
        emptyState={
          <EmptyState
            title="No items match"
            description="Try another category or clear the search."
          />
        }
      />

      <EleraCard className="p-4">
        <p className="text-[12px] text-muted-foreground">
          Master pricing, recipes, channel setup and item publishing stay with
          the owner/admin workspace. Item-level operational detail lands in a
          later phase; availability changes affect both storefront variants and
          waiter ordering.
        </p>
      </EleraCard>
    </div>
  )
}
