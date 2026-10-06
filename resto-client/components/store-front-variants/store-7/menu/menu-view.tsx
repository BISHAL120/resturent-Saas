"use client"

import * as React from "react"
import { Search, X } from "lucide-react"

import { matchesFacets, useStorefrontCatalog } from "@/components/storefront/queries/storefront"
import { ChipButton, DietMark, SkeletonBlock } from "../common/ui"
import { DishRow } from "./dish-row"

export type MenuFilters = {
  diet: "veg" | "nonveg" | null
  popular: boolean
  offers: boolean
  available: boolean
}

const DEFAULT_FILTERS: MenuFilters = {
  diet: null,
  popular: false,
  offers: false,
  available: false,
}

/**
 * Full menu — sticky search + filters, category rail and sectioned dish
 * rows. Also powers `/category/[slug]` by preselecting a category.
 */
export function MenuView({
  initialCategorySlug,
}: {
  initialCategorySlug?: string
}) {
  const catalog = useStorefrontCatalog()
  const [term, setTerm] = React.useState("")
  const [filters, setFilters] = React.useState<MenuFilters>(DEFAULT_FILTERS)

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
  const [categoryId, setCategoryId] = React.useState<string | null>(
    initialCategory?.id ?? null
  )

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
        rows: filtered
          .filter((item) => item.categoryId === category.id)
          .sort(
            (a, b) => Number(b.tags.length > 0) - Number(a.tags.length > 0)
          ),
      }))
      .filter((section) => section.rows.length > 0)
  }, [categories, categoryId, filtered])

  const hasItems = items.length > 0
  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setTerm("")
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
          {initialCategory?.name ?? "Menu"}
        </h1>
        <p className="mt-0.5 text-[12px] text-[var(--store-muted)]">
          {filtered.length} dish{filtered.length === 1 ? "" : "es"}
          {initialCategory
            ? ` in ${initialCategory.short}`
            : " · fresh from the kitchen"}
        </p>
      </header>

      <div className="sticky top-[56px] z-30 -mx-4 space-y-2.5 border-b border-[var(--store-divider)] bg-[var(--store-canvas)]/95 px-4 pt-2 pb-3 backdrop-blur">
        <div className="relative">
          <Search
            className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#fc8019]"
            aria-hidden
          />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search the menu"
            aria-label="Search the menu"
            className="h-12 w-full rounded-xl border border-[var(--store-divider)] bg-card pr-10 pl-10 text-base outline-none placeholder:text-[var(--store-muted)] focus-visible:ring-2 focus-visible:ring-[#fc8019] sm:text-sm"
          />
          {term && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setTerm("")}
              className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-[var(--store-muted)]"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>

        <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4">
          <ChipButton
            active={filters.diet === "veg"}
            onClick={() =>
              setFilters({
                ...filters,
                diet: filters.diet === "veg" ? null : "veg",
              })
            }
          >
            <DietMark diet="veg" />
            Veg
          </ChipButton>
          <ChipButton
            active={filters.diet === "nonveg"}
            onClick={() =>
              setFilters({
                ...filters,
                diet: filters.diet === "nonveg" ? null : "nonveg",
              })
            }
          >
            <DietMark diet="nonveg" />
            Non-veg
          </ChipButton>
          <ChipButton
            active={filters.popular}
            onClick={() =>
              setFilters({ ...filters, popular: !filters.popular })
            }
          >
            Popular
          </ChipButton>
          <ChipButton
            active={filters.offers}
            onClick={() => setFilters({ ...filters, offers: !filters.offers })}
          >
            Offers
          </ChipButton>
          <ChipButton
            active={filters.available}
            onClick={() =>
              setFilters({ ...filters, available: !filters.available })
            }
          >
            Available now
          </ChipButton>
        </div>

        {!initialCategorySlug && categories.length > 0 && (
          <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4">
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
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      )}

      {!catalog.isLoading && !hasItems && (
        <p className="py-12 text-center text-[13px] text-[var(--store-muted)]">
          The menu is being updated. Check back shortly.
        </p>
      )}

      {hasItems && sections.length === 0 && (
        <div className="space-y-3 py-10 text-center">
          <p className="text-[13px] font-semibold text-[var(--store-ink)]">
            Nothing matches those filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="text-[12px] font-bold text-[#fc8019]"
          >
            Clear filters
          </button>
        </div>
      )}

      {sections.map((section) => (
        <section key={section.category.id} className="space-y-1">
          <h2 className="pt-2 text-[15px] font-extrabold tracking-tight text-[var(--store-ink)]">
            {section.category.name}
            <span className="ml-2 text-[11px] font-semibold text-[var(--store-muted)]">
              {section.rows.length}
            </span>
          </h2>
          <ul>
            {section.rows.map((item) => (
              <DishRow key={item.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
