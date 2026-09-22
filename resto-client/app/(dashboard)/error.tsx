/**
 * Dashboard error boundary.
 *
 * Rendered when a server component inside `(dashboard)` throws.
 * Provides a "Try again" action that re-runs the segment.
 */
"use client"

import * as React from "react"

import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  React.useEffect(() => {
    // eslint-disable-next-line no-console
    console.error("[dashboard] segment error:", error)
  }, [error])

  return (
    <div className="min-h-[60vh] grid place-items-center px-6">
      <div className="max-w-md w-full rounded-2xl bg-card border border-border p-8 text-center space-y-3">
        <div className="size-10 rounded-xl bg-rose-100 text-rose-700 grid place-items-center mx-auto dark:bg-rose-900/40 dark:text-rose-200">
          <svg
            viewBox="0 0 16 16"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
          >
            <circle cx="8" cy="8" r="6" />
            <path d="M8 5v3M8 11v.5" strokeLinecap="round" />
          </svg>
        </div>
        <h2 className="text-[18px] font-semibold tracking-tight">
          Something went wrong
        </h2>
        <p className="text-[13px] text-muted-foreground">
          {error.message || "An unexpected error occurred while rendering this page."}
        </p>
        {error.digest && (
          <p className="text-[11px] text-muted-foreground font-mono">
            digest · {error.digest}
          </p>
        )}
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button variant="outline" onClick={reset} className="rounded-xl">
            Try again
          </Button>
          <Button asChild className="rounded-xl">
            <Link href="/dashboard">Back to overview</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
