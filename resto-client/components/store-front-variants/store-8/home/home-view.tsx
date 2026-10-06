"use client"

import * as React from "react"

import { useStorefrontCatalog } from "@/components/storefront/queries/storefront"

import { CategorySlider } from "./category-slider"
import { Footer } from "./footer"
import { HeroProfile } from "./hero-profile"
import { Newsletter } from "./newsletter"
import { OffersSlider } from "./offers-slider"
import { QuickActions } from "./quick-actions"
import { RecentlyOrdered } from "./recently-ordered"
import { RewardsCard } from "./rewards-card"
import { SearchBar } from "./search-bar"
import { SectionRail } from "./section-rail"
import { Skeleton } from "../common/ui"

/**
 * Store-8 home — spec §39 flow: cover profile, quick actions, search,
 * categories, offers, best sellers, category rails, recently ordered,
 * rewards, newsletter, restaurant info.
 */
export function HomeView({
  tenantName,
  logoUrl,
}: {
  tenantName: string
  logoUrl: string | null
}) {
  const catalog = useStorefrontCatalog()

  const items = React.useMemo(() => catalog.data?.items ?? [], [catalog.data])
  const categories = React.useMemo(
    () => catalog.data?.categories ?? [],
    [catalog.data]
  )

  const bestSellers = React.useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.tags.includes("bestseller") || item.tags.includes("popular")
        )
        .slice(0, 10),
    [items]
  )

  if (catalog.isLoading) {
    return (
      <div className="space-y-5 pt-4">
        <Skeleton className="h-[190px] w-full rounded-[20px]" />
        <Skeleton className="mx-auto h-6 w-40" />
        <Skeleton className="h-12 w-full" />
        <div className="flex gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[76px] w-[76px]" />
          ))}
        </div>
        <Skeleton className="h-[180px] w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-7 pt-0">
      <HeroProfile tenantName={tenantName} logoUrl={logoUrl} />
      <QuickActions />
      <SearchBar />
      <CategorySlider categories={categories} />
      <OffersSlider />
      <SectionRail
        title="Best Sellers"
        href="/store-8/menu"
        items={bestSellers}
      />
      {categories.map((category) => (
        <SectionRail
          key={category.id}
          title={category.name}
          href={`/store-8/category/${category.slug}`}
          items={items
            .filter((item) => item.categoryId === category.id)
            .slice(0, 8)}
        />
      ))}
      <RecentlyOrdered items={items} />
      <RewardsCard />
      <Newsletter />
      <Footer tenantName={tenantName} />
    </div>
  )
}
