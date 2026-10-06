"use client"

import Link from "next/link"

import type { StorefrontCategory } from "@/lib/mock-data/storefront"

import { DishImage, SectionHeader } from "../common/ui"

/** Category slider (spec §12) — 76px images, free scroll, no scrollbar. */
export function CategorySlider({
  categories,
}: {
  categories: StorefrontCategory[]
}) {
  if (categories.length === 0) return null

  return (
    <section>
      <SectionHeader title="Categories" href="/store-8/menu" />
      <div className="-mx-4 mt-3 no-scrollbar flex snap-proximity gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/store-8/category/${category.slug}`}
            className="flex w-[76px] shrink-0 snap-start flex-col items-center gap-2"
          >
            <DishImage
              src={category.imageUrl}
              alt={category.short}
              className="size-[76px]"
              sizes="76px"
              rounded="rounded-[16px]"
            />
            <span className="text-center text-[12px] leading-4 font-medium text-[var(--foreground)]">
              {category.short}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
