/** Reporting range presets shared by the admin report screens. */
export type RangePreset = "today" | "7d" | "30d" | "90d"

export function rangeFor(
  preset: RangePreset,
  now = new Date()
): { from: string; to: string } {
  const to = now
  if (preset === "today") {
    const from = new Date(
      Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate())
    )
    return { from: from.toISOString(), to: to.toISOString() }
  }
  const days = preset === "7d" ? 7 : preset === "30d" ? 30 : 90
  return {
    from: new Date(to.getTime() - days * 24 * 3600_000).toISOString(),
    to: to.toISOString(),
  }
}

export function rangeQuery(range: { from: string; to: string }): string {
  return (
    "?from=" +
    encodeURIComponent(range.from) +
    "&to=" +
    encodeURIComponent(range.to)
  )
}
