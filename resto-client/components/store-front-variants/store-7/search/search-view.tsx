"use client"

import * as React from "react"
import { Search, X } from "lucide-react"

import { DishRow } from "../menu/dish-row"
import {
  searchStorefrontItems,
  useStorefrontCatalog,
} from "@/components/storefront/queries/storefront"
import { recentsStore, pushRecentSearch } from "@/lib/storefront/state"
import { SkeletonBlock } from "../common/ui"

/** Menu search with recent-term history. */
export function SearchView() {
  const catalog = useStorefrontCatalog()
  const recents = recentsStore.useStore()
  const [term, setTerm] = React.useState("")

  const items = React.useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const results = React.useMemo(
    () => searchStorefrontItems(items, term),
    [items, term]
  )

  function commit(next: string) {
    setTerm(next)
    pushRecentSearch(next)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-[24px] font-extrabold tracking-tight text-[var(--store-ink)]">
        Search
      </h1>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          commit(term)
        }}
        className="relative"
      >
        <Search
          className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#fc8019]"
          aria-hidden
        />
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search dishes, drinks, ingredients"
          aria-label="Search dishes"
          autoFocus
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
      </form>

      {term.trim().length === 0 && (
        <div className="space-y-3">
          {recents.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
                Recent searches
              </h2>
              <div className="flex flex-wrap gap-2">
                {recents.map((recent) => (
                  <button
                    key={recent}
                    type="button"
                    onClick={() => commit(recent)}
                    className="rounded-full border border-[var(--store-divider)] bg-card px-3.5 py-2 text-[12px] font-semibold text-[var(--store-muted)]"
                  >
                    {recent}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-2">
            <h2 className="text-[12px] font-bold tracking-wide text-[var(--store-muted)] uppercase">
              Popular right now
            </h2>
            <div className="flex flex-wrap gap-2">
              {["Biryani", "Pizza", "Burger", "Dessert", "Coffee"].map(
                (suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => commit(suggestion)}
                    className="rounded-full border border-dashed border-[#fc8019]/50 bg-[#fff1e6]/50 px-3.5 py-2 text-[12px] font-semibold text-[#b45309]"
                  >
                    {suggestion}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {catalog.isLoading && (
        <div className="space-y-3">
          <SkeletonBlock className="h-24" />
          <SkeletonBlock className="h-24" />
        </div>
      )}

      {!catalog.isLoading && term.trim().length > 0 && (
        <>
          <p className="text-[12px] text-[var(--store-muted)]">
            {results.length} result{results.length === 1 ? "" : "s"} for “
            {term.trim()}”
          </p>
          {results.length === 0 ? (
            <div className="space-y-2 py-12 text-center">
              <p className="text-[14px] font-bold text-[var(--store-ink)]">
                No dishes found
              </p>
              <p className="text-[12px] text-[var(--store-muted)]">
                Try a different dish, drink or ingredient.
              </p>
            </div>
          ) : (
            <ul>
              {results.map((item) => (
                <DishRow key={item.id} item={item} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
