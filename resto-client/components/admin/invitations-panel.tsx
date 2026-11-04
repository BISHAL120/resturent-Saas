"use client"

/**
 * Invitations panel — used on the Staff roles screen.
 *
 * Invitations are created by email; acceptance happens through Better Auth's
 * organization invitation endpoint at /invitations/accept?id=<invitationId>.
 */
import * as React from "react"

import { EmptyState } from "@/components/dashboard/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  useAdminInvitations,
  useCreateInvitation,
  useRevokeInvitation,
} from "./queries/invitations"

export function InvitationsPanel() {
  const query = useAdminInvitations()
  const create = useCreateInvitation()
  const revoke = useRevokeInvitation()
  const [email, setEmail] = React.useState("")
  const [invited, setInvited] = React.useState<string | null>(null)

  return (
    <section className="rounded-2xl border border-border bg-card">
      <header className="border-b border-border bg-muted/40 px-4 py-2.5">
        <h2 className="text-sm font-semibold">Pending invitations</h2>
        <p className="text-xs text-muted-foreground">
          Invite by email. Roles are assigned after the teammate accepts.
        </p>
      </header>

      <form
        className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          const value = email.trim().toLowerCase()
          if (!value) return
          create.mutate(value, {
            onSuccess: () => {
              setInvited(value)
              setEmail("")
            },
          })
        }}
      >
        <Input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="teammate@restaurant.com"
          aria-label="Invite email"
          className="rounded-xl"
        />
        <Button
          type="submit"
          className="rounded-xl"
          disabled={create.isPending || email.trim() === ""}
        >
          {create.isPending ? "Inviting…" : "Invite"}
        </Button>
      </form>

      {create.isError && (
        <p className="px-4 pt-3 text-xs text-destructive">
          {create.error instanceof Error ? create.error.message : "Could not invite."}
        </p>
      )}
      {invited && !create.isError && (
        <p className="px-4 pt-3 text-xs text-emerald-600">
          Invitation created for {invited}. Acceptance link:{" "}
          <span className="font-mono">/invitations/accept?id=&lt;id&gt;</span>
        </p>
      )}

      {query.isError ? (
        <p className="p-4 text-xs text-destructive">
          {query.error instanceof Error ? query.error.message : "Could not load invitations."}
        </p>
      ) : query.isPending ? (
        <div className="h-20 animate-pulse bg-muted/20" />
      ) : (query.data?.length ?? 0) === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No pending invitations"
            description="Invitations you send appear here until accepted or revoked."
          />
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {query.data?.map((invitation) => (
            <li
              key={invitation.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">{invitation.email}</p>
                <p className="text-[11px] text-muted-foreground">
                  Expires {invitation.expiresAt.slice(0, 10)} · id{" "}
                  <span className="font-mono">{invitation.id.slice(0, 8)}…</span>
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 self-start rounded-lg text-destructive sm:self-auto"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(invitation.id)}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}

      {revoke.isError && (
        <p className="px-4 pb-3 text-xs text-destructive">
          {revoke.error instanceof Error ? revoke.error.message : "Could not revoke."}
        </p>
      )}
    </section>
  )
}
