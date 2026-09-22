/**
 * Client-side accept / decline buttons for the invitation page.
 */
"use client"

import * as React from "react"

import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { extractErrorMessage, api } from "@/lib/api/client"
import { authClient } from "@/lib/auth-client"

export function AcceptActions({ invitationId }: { invitationId: string }) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()

  function accept() {
    startTransition(async () => {
      try {
        const res = await api.post<{ organizationId: string }>(
          "/api/invitations/accept",
          { invitationId },
        )
        await authClient.organization.setActive({
          organizationId: res.organizationId,
        })
        toast.success("Invitation accepted")
        router.replace("/dashboard")
        router.refresh()
      } catch (err) {
        toast.error(extractErrorMessage(err))
      }
    })
  }

  function decline() {
    startTransition(async () => {
      try {
        await authClient.organization.rejectInvitation({
          invitationId,
        })
        toast.success("Invitation declined")
        router.replace("/sign-in")
      } catch (err) {
        toast.error(extractErrorMessage(err))
      }
    })
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        variant="outline"
        className="rounded-xl"
        disabled={pending}
        onClick={decline}
      >
        Decline
      </Button>
      <Button
        className="rounded-xl"
        disabled={pending}
        onClick={accept}
      >
        {pending ? "Joining…" : "Accept & join"}
      </Button>
    </div>
  )
}
