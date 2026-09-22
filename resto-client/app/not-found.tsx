/**
 * Root 404 page — rendered when a path outside `(dashboard)` doesn't
 * resolve (e.g. `/foo`). Inside `(dashboard)` the segment's own
 * `not-found.tsx` handles 404s and stays inside the dashboard shell.
 *
 * This page renders inside the root layout (header/footer apply), so
 * we use Tailwind utilities — unlike `global-error.tsx`.
 */
import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function RootNotFound() {
  return (
    <div className="min-h-[60vh] grid place-items-center px-6">
      <div className="max-w-md w-full rounded-2xl bg-card border border-border p-8 text-center space-y-3">
        <div className="text-[12px] font-mono text-muted-foreground">404</div>
        <h2 className="text-[18px] font-semibold tracking-tight">
          Page not found
        </h2>
        <p className="text-[13px] text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/">← Home</Link>
          </Button>
          <Button asChild className="rounded-xl">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
