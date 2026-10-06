"use client"

import Link from "next/link"
import { Search } from "lucide-react"

import { ChipButton, DietMark } from "../common/ui"

export type HomeFilters = {
  diet: "veg" | "nonveg" | null
  popular: boolean
  offers: boolean
  available: boolean
}

export const DEFAULT_HOME_FILTERS: HomeFilters = {
  diet: null,
  popular: false,
  offers: false,
  available: false,
}

/** Search entry + veg/popular/offers availability filters. */
export function Discover({
  filters,
  onChange,
}: {
  filters: HomeFilters
  onChange: (next: HomeFilters) => void
}) {
  return (
    <section className="space-y-2.5">
      <Link
        href="/store-7/search"
        className="flex h-12 items-center gap-2.5 rounded-xl border border-[var(--store-divider)] bg-card px-3.5 text-[13px] text-[var(--store-muted)] transition-colors hover:border-[#fc8019]/50"
      >
        <Search className="size-4 text-[#fc8019]" aria-hidden />
        Search dishes, drinks…
      </Link>

      <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4">
        <ChipButton
          active={filters.diet === "veg"}
          onClick={() =>
            onChange({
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
            onChange({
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
          onClick={() => onChange({ ...filters, popular: !filters.popular })}
        >
          Popular
        </ChipButton>
        <ChipButton
          active={filters.offers}
          onClick={() => onChange({ ...filters, offers: !filters.offers })}
        >
          Offers
        </ChipButton>
        <ChipButton
          active={filters.available}
          onClick={() =>
            onChange({ ...filters, available: !filters.available })
          }
        >
          Available now
        </ChipButton>
      </div>
    </section>
  )
}
