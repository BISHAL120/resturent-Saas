"use client"

/** Hydration-safe "now" clock for age-derived manager metrics. */
import * as React from "react"

export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = React.useState<number | null>(null)

  React.useEffect(() => {
    const update = () => setNow(Date.now())
    const raf = requestAnimationFrame(update)
    const id = setInterval(update, intervalMs)
    return () => {
      cancelAnimationFrame(raf)
      clearInterval(id)
    }
  }, [intervalMs])

  return now
}
