"use client"

import * as React from "react"

import { matchesFacets } from "../queries/storefront"
import { useLocale } from "../lib/storefront-state"
import { useStorefrontCatalog } from "../queries/storefront"
import {
  DishRail,
  CategoryRail,
  OffersRail,
  TrendingRail,
} from "./section-rails"
import { DEFAULT_HOME_FILTERS, Discover, type HomeFilters } from "./discover"
import { Footer } from "./footer"
import { Hero } from "./hero"
import { LoyaltyPreview } from "./loyalty-preview"
import { Newsletter } from "./newsletter"
import { QuickActions } from "./quick-actions"
import { SkeletonBlock } from "../common/ui"

/**
 * Storefront home — sections in the product-spec order: hero, quick
 * actions, search/filters, categories, offers, best sellers, category
 * rails, trending, loyalty, newsletter, footer.
 */
export function HomeView({ tenantName }: { tenantName: string }) {
  const { t } = useLocale()
  const catalog = useStorefrontCatalog()
  const [filters, setFilters] =
    React.useState<HomeFilters>(DEFAULT_HOME_FILTERS)

  const items = React.useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const categories = catalog.data?.categories ?? []

  const filtered = React.useMemo(
    () =>
      items.filter((item) =>
        matchesFacets(item, {
          diet: filters.diet,
          popular: filters.popular,
          offers: filters.offers,
          available: filters.available,
        })
      ),
    [items, filters]
  )

  const bestSellers = React.useMemo(
    () =>
      filtered.filter(
        (item) =>
          item.tags.includes("bestseller") || item.tags.includes("popular")
      ),
    [filtered]
  )

  if (catalog.isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonBlock className="h-44" />
        <SkeletonBlock className="h-20" />
        <SkeletonBlock className="h-12" />
        <SkeletonBlock className="h-40" />
      </div>
    )
  }

  return (
    <div className="space-y-7">
      <Hero tenantName={tenantName} />
      <QuickActions />
      <Discover filters={filters} onChange={setFilters} />
      <CategoryRail categories={categories} />
      <OffersRail />
      <DishRail
        title={t("home.bestSellers")}
        items={bestSellers}
        href="/store-7/menu"
      />
      {categories.map((category) => (
        <DishRail
          key={category.id}
          title={category.name}
          href={`/store-7/category/${category.slug}`}
          items={filtered
            .filter((item) => item.categoryId === category.id)
            .slice(0, 10)}
        />
      ))}
      <TrendingRail items={items} />
      <LoyaltyPreview />
      <Newsletter />
      <Footer tenantName={tenantName} />
    </div>
  )
}
