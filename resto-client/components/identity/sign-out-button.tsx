"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"

export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  const [pending, setPending] = React.useState(false)

  return (
    <Button
      variant="outline"
      className="rounded-xl"
      disabled={pending}
      onClick={() => {
        setPending(true)
        void authClient.signOut().finally(() => {
          window.location.href = "/login"
        })
      }}
    >
      {pending ? "Signing out…" : label}
    </Button>
  )
}
