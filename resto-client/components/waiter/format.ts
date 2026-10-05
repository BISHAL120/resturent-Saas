/** Minor-unit money formatting shared by the waiter surfaces. */

/** Whole-dollar display for glanceable totals (floor cards, KPIs). */
export function formatMoney(minor: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(0)}`
  }
}

/** Exact cents for tickets and bills. */
export function formatMoneyExact(minor: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(2)}`
  }
}
