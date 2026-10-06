"use client"

import * as React from "react"

/** Ticking clock for live surfaces (tracking ETAs, queues, timers). */
export function useNow(intervalMs = 5_000): number {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
