/** Pure guest-cart helpers. */
export type CartItems = Record<string, number>
export type PricedLike = { id: string; priceMinor: number }

export function cartCount(items: CartItems): number {
  return Object.values(items).reduce((sum, quantity) => sum + quantity, 0)
}

export function cartSubtotal(items: CartItems, menu: readonly PricedLike[]): number {
  let total = 0
  for (const [id, quantity] of Object.entries(items)) {
    const item = menu.find((candidate) => candidate.id === id)
    if (!item) continue
    total += item.priceMinor * quantity
  }
  return total
}

export function cartLines(items: CartItems): Array<{ menuItemId: string; quantity: number }> {
  return Object.entries(items)
    .filter(([, quantity]) => quantity > 0)
    .map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
}

export function stepCart(
  items: CartItems,
  menuItemId: string,
  delta: number,
): CartItems {
  const next = { ...items }
  const value = (next[menuItemId] ?? 0) + delta
  if (value <= 0) delete next[menuItemId]
  else next[menuItemId] = Math.min(20, value)
  return next
}
