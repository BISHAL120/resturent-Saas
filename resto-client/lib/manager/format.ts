/** Money/time formatting for manager views — staff fixtures use USD minor units. */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

/**
 * Deterministic business-date label (no locale formatting) so server and
 * client render identical text during hydration.
 */
export function formatBusinessDate(timestamp: number): string {
  const date = new Date(timestamp)
  return `${WEEKDAYS[date.getDay()]} · ${MONTHS[date.getMonth()]} ${date.getDate()}`
}

export function usd(minor: number): string {
  return `$${(minor / 100).toFixed(2)}`
}

export function usdCompact(minor: number): string {
  const value = minor / 100
  if (Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
  }
  return `$${value.toFixed(value % 1 === 0 ? 0 : 2)}`
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  })
}

export function formatDateTime(iso: string): string {
  return `${formatDay(iso)} · ${formatClock(iso)}`
}
