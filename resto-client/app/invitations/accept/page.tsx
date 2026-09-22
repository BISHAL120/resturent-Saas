/**
 * Invitation accept page.
 *
 * Reads `?id=<invitationId>` from the URL on the server, fetches the
 * invitation via Better Auth, and renders a focused accept/decline UI.
 *
 * The client form posts to `POST /api/invitations/accept` (which
 * finalizes the membership) and then asks the user to sign in to
 * pick up the new active organization.
 */
import * as React from "react"

import Link from "next/link"
import { headers as nextHeaders } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { api } from "@/lib/api/client"

import { EleraCard } from "@/components/dashboard/elera-shell"
import { AcceptActions } from "./accept-actions"

type InvitationDetails = {
  id: string
  email: string
  role: string | null
  status: string
  expiresAt: string
  organization: { id: string; name: string; slug: string }
  inviter: { id: string; name: string; email: string }
}

async function fetchInvitation(
  id: string,
): Promise<InvitationDetails | { error: string }> {
  try {
    const res = await auth.api.getInvitation({
      headers: await nextHeaders(),
      query: { id },
    })
    return res as unknown as InvitationDetails
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Could not load invitation"
    return { error: msg }
  }
}

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>
}) {
  const params = await searchParams
  const id = params.id
  if (!id) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
        <EleraCard className="w-full max-w-md p-8 space-y-4">
          <h1 className="text-[20px] font-semibold tracking-tight">
            Invitation missing
          </h1>
          <p className="text-[13px] text-muted-foreground">
            This page expects an <code className="font-mono text-foreground">?id=</code>
            query parameter pointing at your invitation.
          </p>
          <Link
            href="/sign-in"
            className="text-[12px] text-foreground hover:underline"
          >
            Go to sign in
          </Link>
        </EleraCard>
      </main>
    )
  }

  const inv = await fetchInvitation(id)
  if ("error" in inv) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
        <EleraCard className="w-full max-w-md p-8 space-y-4">
          <h1 className="text-[20px] font-semibold tracking-tight">
            Invitation not found
          </h1>
          <p className="text-[13px] text-muted-foreground">
            {inv.error}. Ask the person who invited you for a fresh link,
            or contact support.
          </p>
          <Link
            href="/sign-in"
            className="text-[12px] text-foreground hover:underline"
          >
            Back to sign in
          </Link>
        </EleraCard>
      </main>
    )
  }

  // Determine if the currently-signed-in user is the invitee.
  const session = await auth.api.getSession({ headers: await nextHeaders() })
  const signedInEmail = session?.user?.email?.toLowerCase()
  const inviteeEmail = inv.email?.toLowerCase()
  const isAlreadyMember =
    !!signedInEmail && signedInEmail === inviteeEmail

  return (
    <main className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
      <EleraCard className="w-full max-w-md p-8 space-y-5">
        <div>
          <div className="text-[11px] text-muted-foreground">
            You&apos;ve been invited to
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight mt-1">
            {inv.organization.name}
          </h1>
          <p className="text-[12px] text-muted-foreground mt-1">
            Role: {inv.role ?? "member"} · Invited by{" "}
            <span className="text-foreground">{inv.inviter.name}</span>
          </p>
        </div>

        <div className="rounded-xl bg-muted/60 p-3 text-[12px] text-muted-foreground">
          <div className="flex justify-between gap-2">
            <span>Email on invitation</span>
            <span className="font-mono text-foreground">{inv.email}</span>
          </div>
          <div className="flex justify-between gap-2 mt-1.5">
            <span>Expires</span>
            <span className="text-foreground">
              {new Date(inv.expiresAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        {isAlreadyMember ? (
          <div className="space-y-3">
            <p className="text-[12px] text-muted-foreground">
              You&apos;re already signed in as{" "}
              <span className="text-foreground font-medium">{inviteeEmail}</span>.
              Accept to join <strong>{inv.organization.name}</strong>.
            </p>
            <AcceptActions invitationId={inv.id} />
          </div>
        ) : signedInEmail ? (
          <div className="space-y-3">
            <p className="text-[12px] text-muted-foreground">
              You&apos;re signed in as{" "}
              <span className="text-foreground font-medium">{signedInEmail}</span>,
              but this invitation is for{" "}
              <span className="text-foreground font-medium">{inviteeEmail}</span>.
              Sign out and sign in with that email to accept.
            </p>
            <Link
              href={`/sign-in?next=/invitations/accept?id=${inv.id}`}
              className="block w-full text-center text-[12px] rounded-xl bg-primary text-primary-foreground px-3 py-2 font-medium hover:opacity-90"
            >
              Sign in with invited email
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[12px] text-muted-foreground">
              To accept, sign in or create an account using{" "}
              <span className="font-mono text-foreground">{inv.email}</span>.
            </p>
            <Link
              href={`/sign-up?next=/invitations/accept?id=${inv.id}`}
              className="block w-full text-center text-[12px] rounded-xl bg-primary text-primary-foreground px-3 py-2 font-medium hover:opacity-90"
            >
              Create account &amp; accept
            </Link>
            <Link
              href={`/sign-in?next=/invitations/accept?id=${inv.id}`}
              className="block w-full text-center text-[12px] rounded-xl border border-border px-3 py-2 font-medium hover:bg-muted"
            >
              Sign in &amp; accept
            </Link>
          </div>
        )}

        <p className="text-[10px] text-muted-foreground text-center">
          Invitation ID: <span className="font-mono">{inv.id}</span>
        </p>
      </EleraCard>
    </main>
  )
}
