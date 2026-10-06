import { notFound } from "next/navigation"

import { MenuView } from "@/components/store-front-variants/store-8/menu/menu-view"
import { storefrontCategories } from "@/lib/mock-data/storefront"

export const dynamic = "force-dynamic"

export default async function StoreEightCategoryPage({
  params,
}: {
  params: Promise<{ categorySlug: string }>
}) {
  const { categorySlug } = await params
  const exists = storefrontCategories.some(
    (category) => category.slug === categorySlug
  )
  if (!exists) notFound()

  return <MenuView initialCategorySlug={categorySlug} />
}
