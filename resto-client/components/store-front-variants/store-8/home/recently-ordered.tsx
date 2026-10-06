"use client"

import * as React from "react"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"
import { cn } from "@/lib/utils"

import { DishImage, SectionHeader } from "../common/ui"

const ORDER_AGES = [3, 5, 8, 12, 16, 21, 27, 33]

/**
 * Recently ordered (spec §18) — anonymized social proof on a slow marquee
 * that pauses on hover or touch.
 */
export function RecentlyOrdered({ items }: { items: StorefrontMenuItem[] }) {
  const [paused, setPaused] = React.useState(false)

  const picks = React.useMemo(
    () => items.filter((item) => !item.soldOut).slice(0, 8),
    [items]
  )

  if (picks.length === 0) return null

  const doubled = [...picks, ...picks]

  return (
    <section>
      <SectionHeader title="Recently Ordered" />
      <div
        className="group relative -mx-4 mt-3 overflow-hidden sm:-mx-6 lg:-mx-8"
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        <div
          className={cn(
            "flex w-max animate-[marquee_44s_linear_infinite] gap-2.5 px-4 sm:px-6 lg:px-8",
            paused
              ? "[animation-play-state:paused]"
              : "group-hover:[animation-play-state:paused] motion-reduce:animate-none"
          )}
        >
          {doubled.map((item, index) => (
            <div
              key={`${item.id}-${index}`}
              // The second half duplicates the first for the seamless loop —
              // keep it out of the accessibility tree.
              aria-hidden={index >= picks.length}
              className="flex w-[212px] shrink-0 items-center gap-2.5 rounded-[14px] border border-[var(--store8-border-soft)] bg-card p-2.5"
            >
              <DishImage
                src={item.imageUrl}
                alt={item.name}
                className="size-12"
                sizes="48px"
                rounded="rounded-[10px]"
              />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                  {item.name}
                </div>
                <div className="text-[11px] text-[var(--store8-text-muted)]">
                  Ordered {ORDER_AGES[index % ORDER_AGES.length]} min ago
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
