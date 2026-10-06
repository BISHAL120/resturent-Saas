import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { FoodView } from "@/components/store-front-variants/store-8/dish/food-view"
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

export default async function StoreEightDishPage({
  params,
}: {
  params: Promise<{ dishSlug: string }>
}) {
  const { dishSlug } = await params
  if (!storefrontItemBySlug(dishSlug)) notFound()

  return <FoodView slug={dishSlug} />
}
