"use client"

import * as React from "react"
import { Search, X } from "lucide-react"

import {
  searchStorefrontItems,
  useStorefrontCatalog,
} from "@/components/storefront/queries/storefront"
import { pushRecentSearch, recentsStore } from "@/lib/storefront/state"

import { DishRow } from "../menu/dish-row"
import { Skeleton } from "../common/ui"

const SUGGESTIONS = ["Biryani", "Pizza", "Burger", "Dessert", "Coffee"]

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
    <div className="space-y-4 pt-3">
      <h1 className="text-[22px] leading-7 font-bold text-[var(--foreground)]">
        Search
      </h1>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          commit(term)
        }}
        className="relative"
      >
        <Search
          className="absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[var(--foreground)]"
          aria-hidden
        />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search food, drinks..."
          aria-label="Search dishes"
          autoFocus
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
      </form>

      {term.trim().length === 0 && (
        <div className="space-y-5">
          {recents.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
                Recent searches
              </h2>
              <div className="flex flex-wrap gap-2">
                {recents.map((recent) => (
                  <button
                    key={recent}
                    type="button"
                    onClick={() => commit(recent)}
                    className="rounded-full border border-[var(--border)] bg-card px-3.5 py-2 text-[13px] font-medium text-[var(--store8-text-secondary)]"
                  >
                    {recent}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-2.5">
            <h2 className="text-[13px] font-semibold text-[var(--store8-text-secondary)]">
              Popular right now
            </h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => commit(suggestion)}
                  className="rounded-full bg-[var(--brand-soft)] px-3.5 py-2 text-[13px] font-medium text-[var(--brand)]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {catalog.isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}

      {!catalog.isLoading && term.trim().length > 0 && (
        <>
          <p className="text-[13px] text-[var(--store8-text-muted)] tabular-nums">
            {results.length} result{results.length === 1 ? "" : "s"} for “
            {term.trim()}”
          </p>
          {results.length === 0 ? (
            <div className="space-y-1.5 py-12 text-center">
              <p className="text-[15px] font-semibold text-[var(--foreground)]">
                No dishes found
              </p>
              <p className="text-[13px] text-[var(--store8-text-secondary)]">
                Try a different dish, drink or ingredient.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--store8-border-soft)]">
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
