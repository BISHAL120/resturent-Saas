import { Suspense } from "react"

import { CheckoutView } from "@/components/storefront/live/checkout-view"

export const dynamic = "force-dynamic"

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-16 text-sm text-muted-foreground">
          Loading checkout…
        </div>
      }
    >
      <CheckoutView />
    </Suspense>
  )
}
