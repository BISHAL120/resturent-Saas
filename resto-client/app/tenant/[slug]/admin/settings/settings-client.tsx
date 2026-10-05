/**
 * Settings — Tabs:
 *   Organization — name, slug, timezone, default currency (PATCH /api/organizations/[id])
 *   Branch — info about the active branch (read-only here; editing belongs to a
 *            dedicated branch manager which doesn't exist yet)
 *   Members — list + invite + remove via Better Auth's organizationClient
 *   Invitations — list pending + cancel via BA organizationClient
 *   Audit log — placeholder (no endpoint yet)
 *
 * Active organization id comes from the BA session.
 */
"use client"

import * as React from "react"

import { toast } from "sonner"

import { useQuery } from "@tanstack/react-query"

import { authClient } from "@/lib/auth-client"
import { useActiveOrg } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/dashboard/page-header"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"

import { updateOrganizationAction } from "./actions"

type Tab = "organization" | "branch" | "members" | "invitations" | "audit"
export type { Tab }

export type OrgSettings = {
  name: string
  slug: string
  timezone: string
  defaultCurrency: string
}

export function SettingsClient({
  initialTab = "organization",
  initialOrg,
}: {
  initialTab?: Tab
  initialOrg: OrgSettings | null
}) {
  const activeOrg = useActiveOrg()
  const [tab, setTab] = React.useState<Tab>(initialTab)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings"
        subtitle="Organization · branches · members."
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="space-y-4">
        <TabsList className="rounded-xl">
          <TabsTrigger value="organization" className="rounded-lg">
            Organization
          </TabsTrigger>
          <TabsTrigger value="branch" className="rounded-lg">
            Branch
          </TabsTrigger>
          <TabsTrigger value="members" className="rounded-lg">
            Members
          </TabsTrigger>
          <TabsTrigger value="invitations" className="rounded-lg">
            Invitations
          </TabsTrigger>
          <TabsTrigger value="audit" className="rounded-lg">
            Audit log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="organization">
          <OrganizationTab initialOrg={initialOrg} />
        </TabsContent>
        <TabsContent value="branch">
          <BranchTab />
        </TabsContent>
        <TabsContent value="members">
          {activeOrg?.id ? (
            <MembersTab />
          ) : (
            <EmptyState
              title="No active organization"
              description="Members are scoped to an organization."
            />
          )}
        </TabsContent>
        <TabsContent value="invitations">
          {activeOrg?.id ? (
            <InvitationsTab />
          ) : (
            <EmptyState
              title="No active organization"
              description="Invitations are scoped to an organization."
            />
          )}
        </TabsContent>
        <TabsContent value="audit">
          <EmptyState
            title="Audit log coming soon"
            description="The audit-log endpoint isn't implemented yet."
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function OrganizationTab({ initialOrg }: { initialOrg: OrgSettings | null }) {
  const [name, setName] = React.useState(initialOrg?.name ?? "")
  const [timezone, setTimezone] = React.useState(initialOrg?.timezone ?? "UTC")
  const [defaultCurrency, setDefaultCurrency] = React.useState(
    initialOrg?.defaultCurrency ?? "USD",
  )
  const [saving, setSaving] = React.useState(false)

  if (!initialOrg) {
    return (
      <EmptyState
        title="Couldn't load organization"
        description="The workspace could not be resolved for this host."
      />
    )
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
          const res = await updateOrganizationAction({
            name,
            timezone,
            defaultCurrency,
          })
          if (res.success) {
            toast.success("Organization updated")
          } else {
            toast.error(res.error)
          }
        } finally {
          setSaving(false)
        }
      }}
      className="rounded-2xl bg-card border border-border p-4 space-y-3 max-w-xl"
    >
      <Field label="Name">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-xl"
        />
      </Field>
      <Field label="Slug">
        <Input value={initialOrg.slug} disabled className="rounded-xl font-mono" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Timezone">
          <Input
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="UTC"
            className="rounded-xl"
          />
        </Field>
        <Field label="Default currency">
          <select
            value={defaultCurrency}
            onChange={(e) => setDefaultCurrency(e.target.value)}
            className="h-9 w-full rounded-xl border border-border bg-card px-2 text-[12px] font-mono uppercase"
          >
            <option value="USD">USD</option>
            <option value="BDT">BDT</option>
          </select>
        </Field>
      </div>
      <Separator />
      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="rounded-xl">
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}

function BranchTab() {
  const { branchId, branches } = useActiveBranch()
  const branch = branches.find((b) => b.id === branchId) ?? null

  if (!branch) {
    return (
      <EmptyState
        title="No branch selected"
        description="Switch to a branch from the topbar."
      />
    )
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-4 space-y-2 max-w-xl">
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-muted-foreground">Name</span>
        <span className="font-medium">{branch.name}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-muted-foreground">Slug</span>
        <span className="font-mono">{branch.slug}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-muted-foreground">Status</span>
        <span className="font-medium capitalize">{branch.status}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-muted-foreground">Open status</span>
        <span className="font-medium capitalize">
          {branch.openStatus ?? "—"}
        </span>
      </div>
      <Separator />
      <div className="text-[11px] text-muted-foreground">
        Branch editing lives in a dedicated branch manager that hasn&apos;t
        shipped yet. Use the API to update hours, tax, and currency for now.
      </div>
    </div>
  )
}

type MemberRow = {
  id: string
  userId: string
  role: string
  createdAt: string
  user?: { name: string; email: string }
}

function MembersTab() {
  const membersQuery = useQuery({
    queryKey: ["organization", "members"] as const,
    queryFn: async (): Promise<MemberRow[]> => {
      const res = await authClient.organization.listMembers({})
      if (res.error) {
        throw new Error(res.error.message ?? "Couldn't load members")
      }
      // BA returns dates as Date objects; coerce to strings for our
      // serialised shape. Cast through `unknown` because the BA type
      // and our table row shape intentionally diverge on date type.
      const raw =
        (
          res.data as unknown as {
            members?: Array<{
              id: string
              userId: string
              role: string
              createdAt: string | Date
              user?: { name: string; email: string }
            }>
          }
        )?.members ?? []
      return raw.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        createdAt:
          typeof m.createdAt === "string"
            ? m.createdAt
            : m.createdAt.toISOString(),
        user: m.user,
      }))
    },
  })

  const members = membersQuery.data ?? []

  if (membersQuery.isPending) {
    return <div className="h-32 rounded-2xl bg-muted animate-pulse" />
  }

  if (membersQuery.isError) {
    return (
      <EmptyState
        title="Couldn't load members"
        description={membersQuery.error.message}
        action={
          <Button onClick={() => membersQuery.refetch()} className="rounded-xl">
            Retry
          </Button>
        }
      />
    )
  }

  if (members.length === 0) {
    return (
      <EmptyState
        title="Just you"
        description="You're the only member of this organization."
      />
    )
  }

  return (
    <ul className="rounded-2xl bg-card border border-border divide-y divide-border">
      {members.map((m) => (
        <li key={m.id} className="px-4 py-3 flex items-center gap-3">
          <div className="size-8 rounded-full bg-muted grid place-items-center text-[12px] font-medium">
            {(m.user?.name ?? m.user?.email ?? "?")
              .slice(0, 1)
              .toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-medium truncate">
              {m.user?.name ?? "—"}
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              {m.user?.email}
            </div>
          </div>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-foreground capitalize">
            {m.role}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="rounded-xl"
            onClick={async () => {
              if (
                !window.confirm(
                  `Remove ${m.user?.email ?? m.userId} from this organization?`,
                )
              )
                return
              const res = await authClient.organization.removeMember({
                memberIdOrEmail: m.id,
              })
              if (res.error) {
                toast.error(res.error.message ?? "Couldn't remove member")
              } else {
                toast.success("Member removed")
                void membersQuery.refetch()
              }
            }}
          >
            Remove
          </Button>
        </li>
      ))}
    </ul>
  )
}

type InvitationRow = {
  id: string
  email: string
  role: string
  status: string
  expiresAt: string
}

function InvitationsTab() {
  const [email, setEmail] = React.useState("")
  const [role, setRole] = React.useState<"member" | "admin" | "owner">(
    "member",
  )
  const [sending, setSending] = React.useState(false)

  const invitationsQuery = useQuery({
    queryKey: ["organization", "invitations"] as const,
    queryFn: async (): Promise<InvitationRow[]> => {
      const res = await authClient.organization.listInvitations({})
      if (res.error) {
        throw new Error(res.error.message ?? "Couldn't load invitations")
      }
      // BA returns the invitations array as `data`; dates may already be
      // ISO strings over the wire but are coerced defensively.
      const raw =
        (res.data as unknown as Array<{
          id: string
          email: string
          role: string
          status: string
          expiresAt: string | Date
        }>) ?? []
      return raw.map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status: inv.status,
        expiresAt:
          typeof inv.expiresAt === "string"
            ? inv.expiresAt
            : inv.expiresAt.toISOString(),
      }))
    },
  })

  const invitations = invitationsQuery.data ?? []

  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!email.trim()) return
          setSending(true)
          try {
            const res = await authClient.organization.inviteMember({
              email: email.trim(),
              role,
            })
            if (res.error) {
              toast.error(res.error.message ?? "Couldn't send invitation")
            } else {
              toast.success(`Invitation sent to ${email}`)
              setEmail("")
              void invitationsQuery.refetch()
            }
          } finally {
            setSending(false)
          }
        }}
        className="rounded-2xl bg-card border border-border p-4 flex flex-wrap items-end gap-3"
      >
        <div className="flex-1 min-w-[240px]">
          <Field label="Email">
            <Input
              type="email"
              placeholder="teammate@restaurant.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl"
              required
            />
          </Field>
        </div>
        <div>
          <Field label="Role">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as typeof role)}
              className="h-9 rounded-xl border border-border bg-card px-2 text-[12px] capitalize"
            >
              <option value="member">member</option>
              <option value="admin">admin</option>
              <option value="owner">owner</option>
            </select>
          </Field>
        </div>
        <Button type="submit" disabled={sending} className="rounded-xl">
          {sending ? "Sending…" : "Send invitation"}
        </Button>
      </form>

      {invitationsQuery.isPending ? (
        <div className="h-24 rounded-2xl bg-muted animate-pulse" />
      ) : invitations.length === 0 ? (
        <EmptyState
          title="No pending invitations"
          description="Send one above to add a teammate."
        />
      ) : (
        <ul className="rounded-2xl bg-card border border-border divide-y divide-border">
          {invitations.map((inv) => (
            <li key={inv.id} className="px-4 py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium truncate">
                  {inv.email}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {inv.role} · expires {inv.expiresAt.slice(0, 10)}
                </div>
              </div>
              <span
                className={
                  "text-[10px] px-1.5 py-0.5 rounded-full font-medium capitalize " +
                  (inv.status === "pending"
                    ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200"
                    : inv.status === "accepted"
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
                    : "bg-muted text-muted-foreground")
                }
              >
                {inv.status}
              </span>
              {inv.status === "pending" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  onClick={async () => {
                    const res = await authClient.organization.cancelInvitation(
                      { invitationId: inv.id },
                    )
                    if (res.error) {
                      toast.error(
                        res.error.message ?? "Couldn't cancel invitation",
                      )
                    } else {
                      toast.success("Invitation cancelled")
                      void invitationsQuery.refetch()
                    }
                  }}
                >
                  Cancel
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────────

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}

