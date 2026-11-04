/**
 * Price input parsing for admin forms. The API takes integer minor units; the
 * UI takes a decimal string.
 */
export function priceToMinor(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "")
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null
  const [whole, fraction = ""] = cleaned.split(".")
  const cents = (fraction + "00").slice(0, 2)
  const value = Number(whole) * 100 + Number(cents)
  if (!Number.isSafeInteger(value) || value < 0) return null
  return value
}

export function minorToPrice(minor: number): string {
  return (minor / 100).toFixed(2)
}
