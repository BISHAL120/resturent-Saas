"use client"

/**
 * Invitation acceptance. Requires a session; if the guest is signed out the
 * login page brings them back here.
 */
import * as React from "react"

import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import { bindSessionToTenant } from "@/lib/tenant/session-client"

export function AcceptInvitation() {
  const searchParams = useSearchParams()
  const params = useParams<{ slug: string }>()
  const router = useRouter()
  const slug = params?.slug ?? ""
  const invitationId = searchParams.get("id")
  const [state, setState] = React.useState<"working" | "error" | "done">("working")
  const [message, setMessage] = React.useState<string | null>(null)
  const started = React.useRef(false)

  React.useEffect(() => {
    if (!invitationId || started.current) return
    started.current = true
    void (async () => {
      const result = await authClient.organization.acceptInvitation({ invitationId })
      if (result?.error) {
        setState("error")
        setMessage(result.error.message ?? "This invitation could not be accepted.")
        return
      }
      const binding = await bindSessionToTenant(slug)
      if (!binding.organizationId) {
        setState("error")
        setMessage(
          binding.error ??
            "The invitation was accepted, but this session could not be bound to the workspace. Please sign in again.",
        )
        return
      }
      setState("done")
      router.replace("/admin")
    })()
  }, [invitationId, router, slug])

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {!invitationId ? (
        <>
          <h1 className="text-xl font-semibold">Invitation link is incomplete</h1>
          <p className="text-sm text-muted-foreground">
            Open the link from your invitation email, or ask an admin to resend it.
          </p>
          <Button className="rounded-xl" asChild>
            <Link href="/login">Go to sign in</Link>
          </Button>
        </>
      ) : state === "done" ? (
        <>
          <h1 className="text-xl font-semibold">Invitation accepted</h1>
          <p className="text-sm text-muted-foreground">Opening your workspace…</p>
        </>
      ) : state === "error" ? (
        <>
          <h1 className="text-xl font-semibold">Could not accept invitation</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
          <div className="flex gap-2">
            <Button className="rounded-xl" asChild>
              <Link
                href={
                  "/login?next=" +
                  encodeURIComponent("/invitations/accept?id=" + invitationId)
                }
              >
                Sign in and retry
              </Link>
            </Button>
            <Button variant="outline" className="rounded-xl" asChild>
              <Link href="/">Home</Link>
            </Button>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">Accepting invitation…</h1>
          <p className="text-sm text-muted-foreground">One moment.</p>
        </>
      )}
    </div>
  )
}
