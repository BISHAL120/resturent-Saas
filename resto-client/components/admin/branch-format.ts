/** Pure formatting helpers for the branch comparison table. */
export type DeltaTone = "up" | "down" | "flat" | "none"

export function formatDeltaPct(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—"
  if (value === 0) return "0%"
  const sign = value > 0 ? "+" : ""
  return sign + value.toFixed(1) + "%"
}

export function deltaTone(value: number | null): DeltaTone {
  if (value === null || Number.isNaN(value)) return "none"
  if (value > 0) return "up"
  if (value < 0) return "down"
  return "flat"
}

export function deltaClass(tone: DeltaTone): string {
  switch (tone) {
    case "up":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
    case "down":
      return "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
    case "flat":
      return "bg-muted text-muted-foreground"
    case "none":
      return "bg-muted text-muted-foreground"
  }
}
