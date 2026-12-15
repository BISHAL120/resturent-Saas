/**
 * Money conversions at the provider boundary. Internally every amount is an
 * integer in minor units; gateways disagree on whether they want major-unit
 * strings (UddoktaPay) or minor-unit strings (Paddle).
 */

export function minorToMajorString(amountMinor: number): string {
  if (!Number.isFinite(amountMinor)) return "0.00"
  return (Math.round(amountMinor) / 100).toFixed(2)
}

/** Parse a major-unit value such as "100.50" or 100.5 into minor units. */
export function majorToMinor(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value * 100)
  }
  if (typeof value === "string") {
    const text = value.trim()
    if (/^-?\d+(?:\.\d+)?$/.test(text)) return Math.round(Number(text) * 100)
  }
  return undefined
}

/** Parse a value that is already expressed in minor units. */
export function minorFromInteger(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isInteger(value)) return value
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    return Number(value.trim())
  }
  return undefined
}
