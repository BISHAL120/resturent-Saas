/** Money and time formatting for the shared storefront core (BDT demo). */

const TAKA = "৳"

function group(value: number, min: number, max: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  })
}

/** Glanceable whole-taka display (drops paisha when the amount is whole). */
export function formatMoney(minor: number): string {
  const taka = minor / 100
  return `${TAKA}${group(taka, Number.isInteger(taka) ? 0 : 2, 2)}`
}

/** Exact two-decimal display for bills. */
export function formatMoneyExact(minor: number): string {
  return `${TAKA}${group(minor / 100, 2, 2)}`
}

/** "৳1,250" style figure without the symbol (for compact chips). */
export function formatAmount(minor: number): string {
  const taka = minor / 100
  return group(taka, Number.isInteger(taka) ? 0 : 2, 2)
}
