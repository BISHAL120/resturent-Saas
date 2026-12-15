/**
 * Subscription period arithmetic. Months are added in UTC and clamped to the
 * last valid day (31 Jan + 1 month = 28/29 Feb), matching how providers bill.
 */
import type { BillingIntervalName } from "./types"

const DAY_MS = 86_400_000

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date)
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() + months)
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

export function addInterval(
  date: Date,
  interval: BillingIntervalName,
): Date {
  return addMonths(date, interval === "yearly" ? 12 : 1)
}

export function laterOf(a: Date, b: Date): Date {
  return a.getTime() >= b.getTime() ? a : b
}
