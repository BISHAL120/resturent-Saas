/**
 * Pure helpers for the manager live screens (floor + orders).
 */
import { minutesSince } from "@/lib/time"

export { minutesSince }

export type OrderStatusName =
  | "submitted"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled"
  | "draft"

export type OrderLike = {
  status: string
  placedAt: string
}

export type TableLike = {
  status: string
  session: { openedAt: string } | null
}

export function filterOrders<T extends OrderLike>(
  orders: readonly T[],
  status: "all" | OrderStatusName,
): T[] {
  if (status === "all") return [...orders]
  return orders.filter((order) => order.status === status)
}

export function floorSummary(
  tables: readonly TableLike[],
  now = Date.now(),
): {
  total: number
  occupied: number
  free: number
  cleaning: number
  oldestSessionMinutes: number | null
} {
  let occupied = 0
  let free = 0
  let cleaning = 0
  let oldest: number | null = null

  for (const table of tables) {
    if (table.status === "occupied") occupied += 1
    else if (table.status === "free") free += 1
    else if (table.status === "cleaning") cleaning += 1

    if (table.session) {
      const age = minutesSince(table.session.openedAt, now)
      oldest = oldest === null ? age : Math.max(oldest, age)
    }
  }

  return { total: tables.length, occupied, free, cleaning, oldestSessionMinutes: oldest }
}

export function statusTone(status: string): string {
  switch (status) {
    case "submitted":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
    case "accepted":
    case "preparing":
      return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400"
    case "ready":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    case "served":
    case "completed":
      return "border-border bg-muted text-muted-foreground"
    case "cancelled":
      return "border-destructive/30 bg-destructive/10 text-destructive"
    default:
      return "border-border bg-muted text-muted-foreground"
  }
}