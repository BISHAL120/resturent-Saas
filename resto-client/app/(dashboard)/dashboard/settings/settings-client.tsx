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
import { api, qkeys } from "@/lib/api/client"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/dashboard/empty-state"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/dashboard/page-header"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useActiveBranch } from "@/components/dashboard/queries/use-active-branch"

type Tab = "organization" | "branch" | "members" | "invitations" | "audit"
export type { Tab }

export function SettingsClient({
  initialTab = "organization",
}: {
  initialTab?: Tab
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
          {activeOrg?.id ? (
            <OrganizationTab orgId={activeOrg.id} />
          ) : (
            <EmptyState
              title="No active organization"
              description="Sign in to a tenant to manage its settings."
            />
          )}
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

function OrganizationTab({ orgId }: { orgId: string }) {
  const [name, setName] = React.useState("")
  const [timezone, setTimezone] = React.useState("")
  const [defaultCurrency, setDefaultCurrency] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)

  const org = useQueryOrganization(orgId)

  React.useEffect(() => {
    if (org.data && !loaded) {
      setName(org.data.name ?? "")
      setTimezone(org.data.timezone ?? "")
      setDefaultCurrency(org.data.defaultCurrency ?? "")
      setLoaded(true)
    }
  }, [org.data, loaded])

  if (org.isLoading && !loaded) {
    return <div className="h-32 rounded-2xl bg-muted animate-pulse" />
  }
  if (org.isError) {
    return (
      <EmptyState
        title="Couldn't load organization"
        description={(org.error as Error).message}
      />
    )
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
          await api.patch(`/api/organizations/${orgId}`, {
            name: name.trim() || org.data?.name,
            timezone: timezone.trim() || org.data?.timezone,
            defaultCurrency:
              defaultCurrency.trim().toUpperCase() ||
              org.data?.defaultCurrency,
          })
          toast.success("Organization updated")
          org.refetch()
        } catch (e2) {
          toast.error((e2 as Error).message)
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
        <Input value={org.data?.slug ?? ""} disabled className="rounded-xl font-mono" />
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
          <Input
            value={defaultCurrency}
            onChange={(e) => setDefaultCurrency(e.target.value)}
            placeholder="USD"
            maxLength={3}
            className="rounded-xl font-mono uppercase"
          />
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
        Branch editing lives in a dedicated branch manager that hasn't shipped
        yet. Use the API to update hours, tax, and currency for now.
      </div>
    </div>
  )
}

function MembersTab() {
  const [members, setMembers] = React.useState<
    Array<{
      id: string
      userId: string
      role: string
      createdAt: string
      user?: { name: string; email: string }
    }>
  >([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const reload = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await authClient.organization.listMembers({})
    if (res.error) {
      setError(res.error.message ?? "Couldn't load members")
      setMembers([])
    } else {
      // BA returns dates as Date objects; coerce to strings for our
      // serialised shape. Cast through `unknown` because the BA type
      // and our table row shape intentionally diverge on date type.
      const raw = (res.data as unknown as { members?: Array<{
        id: string
        userId: string
        role: string
        createdAt: string | Date
        user?: { name: string; email: string }
      }> })?.members ?? []
      setMembers(
        raw.map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          createdAt:
            typeof m.createdAt === "string"
              ? m.createdAt
              : m.createdAt.toISOString(),
          user: m.user,
        })),
      )
    }
    setLoading(false)
  }, [])

  React.useEffect(() => {
    reload()
  }, [reload])

  return (
    <div className="space-y-3">
      {loading ? (
        <div className="h-32 rounded-2xl bg-muted animate-pulse" />
      ) : error ? (
        <EmptyState
          title="Couldn't load members"
          description={error}
          action={
            <Button onClick={reload} className="rounded-xl">
              Retry
            </Button>
          }
        />
      ) : members.length === 0 ? (
        <EmptyState
          title="Just you"
          description="You're the only member of this organization."
        />
      ) : (
        <ul className="rounded-2xl bg-card border border-border divide-y divide-border">
          {members.map((m) => (
            <li
              key={m.id}
              className="px-4 py-3 flex items-center gap-3"
            >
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
                    reload()
                  }
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function InvitationsTab() {
  const [email, setEmail] = React.useState("")
  const [role, setRole] = React.useState<"member" | "admin" | "owner">(
    "member",
  )
  const [invitations, setInvitations] = React.useState<
    Array<{
      id: string
      email: string
      role: string
      status: string
      expiresAt: string
    }>
  >([])
  const [loading, setLoading] = React.useState(true)
  const [sending, setSending] = React.useState(false)

  const reload = React.useCallback(async () => {
    setLoading(true)
    const res = await authClient.organization.listInvitations({})
    if (!res.error) {
      setInvitations(
        (res.data as { invitations?: typeof invitations })?.invitations ?? [],
      )
    }
    setLoading(false)
  }, [])

  React.useEffect(() => {
    reload()
  }, [reload])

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
              reload()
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

      {loading ? (
        <div className="h-24 rounded-2xl bg-muted animate-pulse" />
      ) : invitations.length === 0 ? (
        <EmptyState
          title="No pending invitations"
          description="Send one above to add a teammate."
        />
      ) : (
        <ul className="rounded-2xl bg-card border border-border divide-y divide-border">
          {invitations.map((inv) => (
            <li
              key={inv.id}
              className="px-4 py-3 flex items-center gap-3"
            >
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
                      reload()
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

// Small inline useQuery for the single org detail; re-using the shared
// apiFetch keeps the call shape consistent with the rest of the app.
function useQueryOrganization(orgId: string) {
  return useQuery({
    queryKey: qkeys.organizations.detail(orgId),
    queryFn: () => api.get<{
      id: string
      name: string
      slug: string
      timezone: string
      defaultCurrency: string
    }>(`/api/organizations/${orgId}`),
  })
}
