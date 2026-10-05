"use client"

/**
 * AgeTimer — live "X minutes ago" ticker for KDS tickets.
 *
 * Updates every 5s to match the KDS poll interval. The current time lives
 * in state and is refreshed from timer callbacks, so render stays pure and
 * SSR/hydration can't disagree. After 30 minutes the text turns amber;
 * after 60 minutes it turns rose (high SLA risk).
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
  const [now, setNow] = React.useState<number | null>(null)

  React.useEffect(() => {
    const update = () => setNow(Date.now())
    // First paint after mount settles the value (~next frame) without
    // reading the clock during render.
    const raf = requestAnimationFrame(update)
    const id = setInterval(update, 5_000)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
    }
  }, [])

  const age =
    now == null
      ? null
      : Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))

  const tone =
    age == null
      ? "text-muted-foreground"
      : age >= dangerAtMin
        ? "text-rose-600 dark:text-rose-400"
        : age >= warnAtMin
          ? "text-amber-700 dark:text-amber-300"
          : "text-muted-foreground"

  return (
    <span
      className={cn("font-mono tabular-nums text-[11px]", tone, className)}
      title={new Date(iso).toLocaleString()}
    >
      {age == null ? "—" : fmtAge(age)}
    </span>
  )
}
