/**
 * Reorder mapping — turns a past order's lines back into cart operations
 * by resolving names against the live catalog.
 */
import type {
  StorefrontMenuItem,
  StorefrontOrder,
} from "@/lib/mock-data/storefront"

export type ReorderPlanItem = {
  item: StorefrontMenuItem
  variantId?: string
  addonIds: string[]
  quantity: number
}

export function reorderPlan(
  order: StorefrontOrder,
  items: readonly StorefrontMenuItem[]
): ReorderPlanItem[] {
  return order.lines.flatMap((line) => {
    const item = items.find(
      (candidate) =>
        candidate.id === line.itemId || candidate.slug === line.slug
    )
    if (!item || item.soldOut) return []

    const variantId = line.variantName
      ? item.variants.find((v) => v.name === line.variantName)?.id
      : undefined
    const addonIds = line.addonNames
      .map((name) => item.addons.find((a) => a.name === name)?.id)
      .filter((id): id is string => !!id)

    return [{ item, variantId, addonIds, quantity: line.quantity }]
  })
}
