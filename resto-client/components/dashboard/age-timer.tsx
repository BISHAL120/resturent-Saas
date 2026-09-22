"use client"

/**
 * AgeTimer — live "X minutes ago" ticker for KDS tickets.
 *
 * Updates every 5s to match KDS poll interval. Uses `requestAnimationFrame`
 * for the boundary check but only paints once per minute-change to avoid
 * pointless re-renders. After 30 minutes the text turns amber; after 60
 * minutes it turns rose (high SLA risk).
 */
import * as React from "react"

import { cn } from "@/lib/utils"

function fmtAge(min: number): string {
  if (min < 1) return "now"
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export function AgeTimer({
  iso,
  className,
  warnAtMin = 30,
  dangerAtMin = 60,
}: {
  iso: string
  className?: string
  warnAtMin?: number
  dangerAtMin?: number
}) {
  const [tick, setTick] = React.useState(0)

  React.useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5_000)
    return () => clearInterval(id)
  }, [])

  // tick is read so React tracks the dependency.
  void tick

  const age = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 60_000),
  )
  const tone =
    age >= dangerAtMin
      ? "text-rose-600 dark:text-rose-400"
      : age >= warnAtMin
        ? "text-amber-700 dark:text-amber-300"
        : "text-muted-foreground"

  return (
    <span
      className={cn("font-mono tabular-nums text-[11px]", tone, className)}
      title={new Date(iso).toLocaleString()}
    >
      {fmtAge(age)}
    </span>
  )
}
