/** Pure helpers for the admin inventory screen. */
export type MovementType = "receipt" | "usage" | "waste" | "adjustment" | "returned"

export function stockState(
  quantity: number,
  reorderLevel: number,
): "low" | "ok" {
  return quantity <= reorderLevel ? "low" : "ok"
}

export function parseDelta(input: string): number | null {
  const cleaned = input.trim()
  if (!/^-?\d+$/.test(cleaned)) return null
  const value = Number.parseInt(cleaned, 10)
  if (!Number.isSafeInteger(value) || value === 0) return null
  return value
}

export function signedDelta(delta: number): string {
  return (delta > 0 ? "+" : "") + delta
}

export function movementLabel(type: string): string {
  switch (type) {
    case "receipt":
      return "Receipt"
    case "usage":
      return "Order usage"
    case "waste":
      return "Waste"
    case "adjustment":
      return "Adjustment"
    case "returned":
      return "Returned"
    default:
      return type
  }
}
