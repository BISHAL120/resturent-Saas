"use client"

import { Button } from "@/components/ui/button"

export default function KitchenError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="p-6">
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
        <h1 className="text-lg font-semibold text-destructive">
          The kitchen display failed
        </h1>
        <p className="text-sm text-muted-foreground">{error.message}</p>
        <Button variant="outline" className="rounded-xl" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  )
}
