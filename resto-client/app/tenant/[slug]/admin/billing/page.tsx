import { Suspense } from "react"

import { BillingLive } from "@/components/admin/billing-live"

export const dynamic = "force-dynamic"

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-border bg-muted/30" />
      }
    >
      <BillingLive />
    </Suspense>
  )
}
