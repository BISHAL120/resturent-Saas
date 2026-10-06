"use client"

import type { StorefrontMenuItem } from "@/lib/mock-data/storefront"

import { ProductCard } from "./product-card"
import { SectionHeader } from "../common/ui"

/** Heading + See All + horizontal product rail (spec §16). */
export function SectionRail({
  title,
  href,
  items,
  actionLabel,
}: {
  title: string
  href?: string
  items: StorefrontMenuItem[]
  actionLabel?: string
}) {
  if (items.length === 0) return null

  return (
    <section>
      <SectionHeader title={title} href={href} actionLabel={actionLabel} />
      <div className="-mx-4 mt-3 no-scrollbar flex snap-proximity gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {items.map((item) => (
          <ProductCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}
