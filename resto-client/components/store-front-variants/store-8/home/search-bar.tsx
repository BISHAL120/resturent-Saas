"use client"

import Link from "next/link"
import { Search, SlidersHorizontal } from "lucide-react"

/** Sticky search bar (spec §11) — soft grey field, no heavy border. */
export function SearchBar() {
  return (
    <div className="sticky top-0 z-30 -mx-4 bg-background px-4 py-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex items-center gap-2">
        <Link
          href="/store-8/search"
          className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[12px] bg-[#F5F5F5] px-4 text-[14px] text-[var(--store8-text-muted)] transition-colors hover:bg-[var(--store8-surface-deep)]"
        >
          <Search
            className="size-[18px] shrink-0 text-[var(--foreground)]"
            aria-hidden
          />
          Search food, drinks...
        </Link>
        <Link
          href="/store-8/menu"
          aria-label="Browse the full menu with filters"
          className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-[#F5F5F5] text-[var(--foreground)] transition-colors hover:bg-[var(--store8-surface-deep)]"
        >
          <SlidersHorizontal className="size-[18px]" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
