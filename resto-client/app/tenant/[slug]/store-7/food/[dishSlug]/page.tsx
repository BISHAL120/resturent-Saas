import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DishDetailView } from "@/components/store-front-variants/store-7/dish/dish-detail-view"
import { storefrontItemBySlug } from "@/lib/mock-data/storefront"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ dishSlug: string }>
}): Promise<Metadata> {
  const { dishSlug } = await params
  const item = storefrontItemBySlug(dishSlug)
  return {
    title: item?.name ?? "Dish",
    description: item?.description,
  }
}

export default async function StoreSevenDishPage({
  params,
}: {
  params: Promise<{ dishSlug: string }>
}) {
  const { dishSlug } = await params
  if (!storefrontItemBySlug(dishSlug)) notFound()

  return <DishDetailView slug={dishSlug} />
}
