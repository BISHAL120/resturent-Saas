/**
 * Pure storefront rules: derive the live open/closed state from a branch's
 * weekday opening hours, its timezone and whether it accepts orders.
 */
import type { DayHours, DayKey, OpeningHours } from "@/modules/floor/branch-profile"

const WEEKDAYS: readonly DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]

export type OpenReason =
  | "accepting_orders"
  | "not_accepting_orders"
  | "outside_hours"
  | "closed_today"
  | "no_hours"

export type OpenStatus = {
  isOpen: boolean
  status: "open" | "closed"
  reason: OpenReason
  nextOpenAt: string | null
  today: DayHours | null
}

type LocalParts = {
  weekday: DayKey
  minutes: number
  year: number
  month: number
  day: number
  second: number
}

function clockMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number)
  return (hour ?? 0) * 60 + (minute ?? 0)
}

function localParts(date: Date, timeZone: string): LocalParts {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
  const parts: Record<string, string> = {}
  for (const part of format.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value
  }
  const weekday = (parts["weekday"] ?? "Sun").toLowerCase().slice(0, 3) as DayKey
  const hour = Number(parts["hour"] ?? "0") % 24
  return {
    weekday: WEEKDAYS.includes(weekday) ? weekday : "sun",
    minutes: hour * 60 + Number(parts["minute"] ?? "0"),
    year: Number(parts["year"] ?? "1970"),
    month: Number(parts["month"] ?? "1"),
    day: Number(parts["day"] ?? "1"),
    second: Number(parts["second"] ?? "0"),
  }
}

function offsetMs(date: Date, timeZone: string): number {
  const local = localParts(date, timeZone)
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    0,
    local.minutes,
    local.second,
  )
  return asUtc - date.getTime()
}

/** Convert a local wall-clock time in `timeZone` to the matching UTC instant. */
function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  minutes: number,
  timeZone: string,
): Date {
  const naive = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60)
  let guess = naive
  for (let attempt = 0; attempt < 2; attempt += 1) {
    guess = naive - offsetMs(new Date(guess), timeZone)
  }
  return new Date(guess)
}

/** True when `minutes` falls inside the day's range; supports overnight hours. */
function isWithin(hours: DayHours, minutes: number): boolean {
  const open = clockMinutes(hours.open)
  const close = clockMinutes(hours.close)
  if (open === close) return false
  if (close > open) return minutes >= open && minutes < close
  return minutes >= open || minutes < close
}

function findNextOpen(
  now: Date,
  timeZone: string,
  hours: OpeningHours,
): string | null {
  for (let offset = 0; offset <= 8; offset += 1) {
    const shifted = new Date(now.getTime() + offset * 86_400_000)
    const local = localParts(shifted, timeZone)
    const dayHours = hours[local.weekday]
    if (!dayHours) continue
    const target = zonedTimeToUtc(
      local.year,
      local.month,
      local.day,
      clockMinutes(dayHours.open),
      timeZone,
    )
    if (target.getTime() > now.getTime()) return target.toISOString()
  }
  return null
}

export function computeOpenStatus(input: {
  now: Date
  timeZone: string
  hours: OpeningHours
  acceptingOrders: boolean
}): OpenStatus {
  const local = localParts(input.now, input.timeZone)
  const today = input.hours[local.weekday] ?? null
  const hasHours = Object.values(input.hours).some(Boolean)
  const inside = today ? isWithin(today, local.minutes) : false

  if (inside && input.acceptingOrders) {
    return {
      isOpen: true,
      status: "open",
      reason: "accepting_orders",
      nextOpenAt: null,
      today,
    }
  }

  if (inside) {
    return {
      isOpen: false,
      status: "closed",
      reason: "not_accepting_orders",
      nextOpenAt: findNextOpen(input.now, input.timeZone, input.hours),
      today,
    }
  }

  return {
    isOpen: false,
    status: "closed",
    reason: !hasHours ? "no_hours" : today ? "outside_hours" : "closed_today",
    nextOpenAt: findNextOpen(input.now, input.timeZone, input.hours),
    today,
  }
}
