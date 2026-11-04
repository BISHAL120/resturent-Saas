/** Display formatting shared across role screens. */
export function formatMoney(minor: number, currency = "USD"): string {
  const amount = minor / 100
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(amount)
  } catch {
    return currency + " " + amount.toFixed(2)
  }
}
