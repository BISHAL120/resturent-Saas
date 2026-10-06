"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Search, SlidersHorizontal, X } from "lucide-react"

import {
  matchesFacets,
  useStorefrontCatalog,
} from "@/components/storefront/queries/storefront"

import { ChipButton, Skeleton } from "../common/ui"
import { DishRow } from "./dish-row"
import {
  countActiveFilters,
  DEFAULT_MENU_FILTERS,
  FilterSheet,
  type MenuFilters,
} from "./filter-sheet"

/**
 * Full menu — sticky search + filters, category chips and sectioned dish
 * rows. Also powers `/category/[slug]` by preselecting a category.
 */
export function MenuView({
  initialCategorySlug,
}: {
  initialCategorySlug?: string
}) {
  const router = useRouter()
  const catalog = useStorefrontCatalog()
  const [term, setTerm] = React.useState("")
  const [filters, setFilters] =
    React.useState<MenuFilters>(DEFAULT_MENU_FILTERS)
  const [filterOpen, setFilterOpen] = React.useState(false)

  const items = React.useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const categories = React.useMemo(
    () => catalog.data?.categories ?? [],
    [catalog.data]
  )

  const initialCategory = React.useMemo(
    () =>
      initialCategorySlug
        ? (categories.find(
            (category) => category.slug === initialCategorySlug
          ) ?? null)
        : null,
    [categories, initialCategorySlug]
  )
  // `undefined` = no user override yet (follow the route); `null` = "All".
  // Deriving instead of snapshotting keeps deep links working on cold load,
  // before the async catalog has resolved.
  const [categoryOverride, setCategoryOverride] = React.useState<
    string | null | undefined
  >(undefined)
  const categoryId =
    categoryOverride !== undefined
      ? categoryOverride
      : (initialCategory?.id ?? null)
  const setCategoryId = setCategoryOverride

  const query = term.trim().toLowerCase()

  const filtered = React.useMemo(
    () =>
      items.filter((item) => {
        if (categoryId && item.categoryId !== categoryId) return false
        if (!matchesFacets(item, filters)) return false
        if (query) {
          const haystack =
            `${item.name} ${item.description} ${item.ingredients.join(" ")}`.toLowerCase()
          if (!haystack.includes(query)) return false
        }
        return true
      }),
    [items, categoryId, filters, query]
  )

  const sections = React.useMemo(() => {
    const source = categoryId
      ? categories.filter((category) => category.id === categoryId)
      : categories
    return source
      .map((category) => ({
        category,
        rows: filtered.filter((item) => item.categoryId === category.id),
      }))
      .filter((section) => section.rows.length > 0)
  }, [categories, categoryId, filtered])

  const activeFilters = countActiveFilters(filters)
  const hasItems = items.length > 0

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3 pt-3">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--store8-surface)] text-[var(--foreground)]"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
            {initialCategory?.name ?? "Menu"}
          </h1>
          <p className="text-[12px] text-[var(--store8-text-muted)] tabular-nums">
            {filtered.length} dish{filtered.length === 1 ? "" : "es"}
          </p>
        </div>
      </header>

      <div className="sticky top-0 z-30 -mx-4 space-y-2.5 bg-background px-4 pt-2 pb-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[var(--foreground)]"
              aria-hidden
            />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search the menu"
              aria-label="Search the menu"
              className="h-12 w-full rounded-[12px] bg-[#F5F5F5] pr-10 pl-11 text-base outline-none placeholder:text-[var(--store8-placeholder)] focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:text-[14px]"
            />
            {term && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setTerm("")}
                className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[var(--store8-text-muted)]"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Filters"
            onClick={() => setFilterOpen(true)}
            className="relative grid size-12 shrink-0 place-items-center rounded-[12px] bg-[#F5F5F5] text-[var(--foreground)]"
          >
            <SlidersHorizontal className="size-[18px]" aria-hidden />
            {activeFilters > 0 && (
              <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-[var(--brand)] text-[10px] font-bold text-[var(--primary-foreground)]">
                {activeFilters}
              </span>
            )}
          </button>
        </div>

        {!initialCategorySlug && categories.length > 0 && (
          <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <ChipButton
              active={categoryId === null}
              onClick={() => setCategoryId(null)}
            >
              All
            </ChipButton>
            {categories.map((category) => (
              <ChipButton
                key={category.id}
                active={categoryId === category.id}
                onClick={() =>
                  setCategoryId(categoryId === category.id ? null : category.id)
                }
              >
                {category.short}
              </ChipButton>
            ))}
          </div>
        )}
      </div>

      {catalog.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      )}

      {!catalog.isLoading && !hasItems && (
        <p className="py-12 text-center text-[13px] text-[var(--store8-text-muted)]">
          The menu is being updated. Check back shortly.
        </p>
      )}

      {hasItems && sections.length === 0 && (
        <div className="space-y-3 py-10 text-center">
          <p className="text-[14px] font-semibold text-[var(--foreground)]">
            Nothing matches those filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilters(DEFAULT_MENU_FILTERS)
              setTerm("")
              setCategoryId(null)
            }}
            className="text-[13px] font-semibold text-[var(--brand)]"
          >
            Clear filters
          </button>
        </div>
      )}

      {sections.map((section) => (
        <section key={section.category.id} className="space-y-1">
          <h2 className="pt-2 text-[18px] leading-6 font-bold text-[var(--foreground)]">
            {section.category.name}
            <span className="ml-2 text-[12px] font-medium text-[var(--store8-text-muted)]">
              {section.rows.length}
            </span>
          </h2>
          <ul className="divide-y divide-[var(--store8-border-soft)] lg:grid lg:grid-cols-2 lg:gap-x-10 lg:divide-y-0 xl:grid-cols-3">
            {section.rows.map((item) => (
              <DishRow key={item.id} item={item} />
            ))}
          </ul>
        </section>
      ))}

      <FilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        filters={filters}
        onChange={setFilters}
      />
    </div>
  )
}
