import { Suspense } from "react"

import { OrderTrack } from "@/components/storefront/live/order-track"

export const dynamic = "force-dynamic"

export default function OrderTrackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-10 text-sm text-muted-foreground">
          Loading order…
        </div>
      }
    >
      <OrderTrack />
    </Suspense>
  )
}
