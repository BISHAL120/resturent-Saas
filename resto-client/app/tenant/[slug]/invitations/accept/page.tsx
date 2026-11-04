import { Suspense } from "react"

import { AcceptInvitation } from "@/components/identity/accept-invitation"

export const dynamic = "force-dynamic"

export default function AcceptInvitationPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted-foreground">
          Loading invitation…
        </div>
      }
    >
      <AcceptInvitation />
    </Suspense>
  )
}
