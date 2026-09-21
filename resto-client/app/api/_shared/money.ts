/**
 * Money helpers. All money values in the database are stored as integer minor
 * units (e.g. $7.60 = 760 cents). These helpers avoid floating-point mistakes.
 */

export function toMinor(amount: number | string): number {
  const n = typeof amount === "string" ? Number(amount) : amount
  if (!Number.isFinite(n)) throw new Error(`Invalid money amount: ${amount}`)
  return Math.round(n * 100)
}

export function toMajor(minor: number | bigint): number {
  const n = typeof minor === "bigint" ? Number(minor) : minor
  return Math.round(n) / 100
}

export function formatMinor(
  minor: number | bigint,
  currency = "USD",
  locale = "en-US",
): string {
  const n = typeof minor === "bigint" ? Number(minor) : minor
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(n / 100)
}

export function sumMinor(values: Array<number | bigint | null | undefined>): number {
  let total = 0
  for (const v of values) {
    if (v == null) continue
    total += typeof v === "bigint" ? Number(v) : v
  }
  return total
}

/** Apply a percentage discount (basis points) and return the discount in minor units. */
export function applyBpsDiscount(
  amountMinor: number,
  bps: number,
): number {
  return Math.round((amountMinor * bps) / 10_000)
}
