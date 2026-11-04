/** Shared, pure time formatting used by role screens. */
export function minutesSince(iso: string, now = Date.now()): number {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return 0
  return Math.max(0, Math.floor((now - then) / 60_000))
}
