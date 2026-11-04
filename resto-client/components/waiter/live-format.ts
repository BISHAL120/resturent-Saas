/**
 * Pure helpers for the waiter screens.
 */
import { formatMoney } from "@/lib/format"

export { formatMoney }

export type PricedItem = { id: string; priceMinor: number; available: boolean }

export function cartQuantity(cart: Readonly<Record<string, number>>): number {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0)
}

export function cartSubtotal(
  cart: Readonly<Record<string, number>>,
  items: readonly PricedItem[],
): number {
  let total = 0
  for (const [id, qty] of Object.entries(cart)) {
    const item = items.find((candidate) => candidate.id === id)
    if (!item || !item.available) continue
    total += item.priceMinor * qty
  }
  return total
}

export function toOrderLines(
  cart: Readonly<Record<string, number>>,
): Array<{ menuItemId: string; quantity: number }> {
  return Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
}

export function canPay(balanceMinor: number, amountMinor: number): boolean {
  return balanceMinor > 0 && amountMinor > 0 && amountMinor <= balanceMinor
}