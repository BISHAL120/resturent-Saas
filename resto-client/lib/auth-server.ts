/**
 * Server-side auth helpers.
 *
 * `requireSession()` is the gate that every `(dashboard)` layout / page
 * uses to ensure a Better Auth session exists. Redirects to `/sign-in`
 * with `?next=` so the user lands back on the original page after login.
 *
 * `requireOrg()` additionally ensures the user has an active org. This
 * is required for any page that hits `/api/*` endpoints protected by
 * `withTenant`.
 */
import "server-only"

import { headers as nextHeaders } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export type AuthedSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>
export type AuthedUser = AuthedSession["user"]
export type AuthedActiveOrgId = NonNullable<AuthedSession["session"]["activeOrganizationId"]>

/**
 * Read the current Better Auth session on the server.
 * Returns `null` when no session exists.
 */
export async function getSession() {
  return auth.api.getSession({ headers: await nextHeaders() })
}

/**
 * Read the current Better Auth session or redirect to `/sign-in`.
 *
 * `next` (optional) is the page to return to after sign-in. Defaults to
 * the current request path.
 */
export async function requireSession(opts?: { next?: string }): Promise<AuthedSession> {
  const session = await getSession()
  if (!session) {
    const next = opts?.next ?? "/dashboard"
    redirect(`/sign-in?next=${encodeURIComponent(next)}`)
  }
  return session
}

/**
 * Ensure the user has an active organization.
 *
 * Use in server components that need tenant-scoped data. Pairs with
 * `withTenant` on the API side.
 */
export async function requireOrg(opts?: { next?: string }): Promise<{
  session: AuthedSession
  organizationId: AuthedActiveOrgId
}> {
  const session = await requireSession(opts)
  let organizationId = session.session.activeOrganizationId

  if (!organizationId) {
    // If Better Auth has no active organization set on the session yet,
    // auto-resolve to the user's primary/first organization
    const { prisma } = await import("@/lib/prisma")
    const member = await prisma.member.findFirst({
      where: { userId: session.user.id },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    })

    if (member && member.organization?.status === "active") {
      organizationId = member.organizationId
      try {
        await auth.api.setActiveOrganization({
          body: { organizationId },
          headers: await nextHeaders(),
        })
      } catch {
        // Non-blocking fallback: continue with resolved organizationId
      }
    }
  }

  if (!organizationId) {
    redirect(`/sign-in?next=${encodeURIComponent(opts?.next ?? "/dashboard")}`)
  }
  return { session, organizationId }
}

/**
 * Resolve the first (default) branch for the active org. Most read-only
 * endpoints accept a `branchId` query param; we default to the first
 * branch sorted by creation time so the dashboard renders immediately
 * even when the user hasn't picked one.
 *
 * Returns `null` if no branches exist yet (rare, but possible right
 * after sign-up if seed data isn't there).
 */
export async function getDefaultBranchId(
  organizationId: string,
): Promise<string | null> {
  const { prisma } = await import("@/lib/prisma")
  const branch = await prisma.branch.findFirst({
    where: { organizationId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
  return branch?.id ?? null
}
