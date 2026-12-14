import type { CartItems } from "./cart"

/** One line from the server order history, as used by the reorder button. */
export type ReorderLine = {
  menuItemId: string | null
  name: string
  quantity: number
  available: boolean
}

export type ReorderResult = {
  items: CartItems
  added: number
  skipped: string[]
}

/**
 * Merge a past order into the current cart. Items that were removed from the
 * menu or are sold out are skipped instead of blocking the whole reorder.
 */
export function addReorderToCart(
  current: CartItems,
  lines: readonly ReorderLine[],
): ReorderResult {
  const items: CartItems = { ...current }
  const skipped: string[] = []
  let added = 0

  for (const line of lines) {
    if (!line.menuItemId || !line.available || line.quantity <= 0) {
      skipped.push(line.name)
      continue
    }

    const existing = items[line.menuItemId] ?? 0
    const next = Math.min(20, existing + line.quantity)
    const delta = next - existing
    if (delta <= 0) {
      skipped.push(line.name)
      continue
    }

    items[line.menuItemId] = next
    added += delta
  }

  return { items, added, skipped }
}
