/**
 * Money helpers. Every amount in this codebase is an integer of minor units
 * (cents/poisha); these helpers reject non-integers instead of rounding them.
 */
export function applyBps(amountMinor: number, rateBps: number): number {
  assertMinor(amountMinor)
  if (!Number.isInteger(rateBps) || rateBps < 0) {
    throw new RangeError("rateBps must be a non-negative integer")
  }
  return Math.round((amountMinor * rateBps) / 10_000)
}

export function sumMinor(values: readonly number[]): number {
  let total = 0
  for (const value of values) {
    assertMinor(value)
    total += value
  }
  return total
}

export function assertMinor(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError("Money must be an integer amount in minor units")
  }
}
