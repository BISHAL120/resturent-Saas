/**
 * Dashboard layout — auth gate + production shell.
 *
 * Every page under `app/(dashboard)/...` renders inside this layout.
 * The layout:
 *   1. Calls `requireSession()` → redirects to `/sign-in?next=...` if
 *      the user isn't signed in.
 *   2. Calls `requireOrg()` → ensures an active org is set. If not,
 *      redirects the same way (the org-switch flow lives at
 *      `/api/sessions/switch-organization`).
 *   3. Wraps children in `<DashboardShell>`, which renders the sidebar,
 *      topbar, theme toggle, and user menu.
 *
 * Note: the actual data fetching happens in each page; the layout only
 * enforces access and provides the shell.
 */
import * as React from "react"

import { headers as nextHeaders } from "next/headers"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { requireOrg, requireSession } from "@/lib/auth-server"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Guard 1: session.
  const session = await requireSession({ next: "/dashboard" })
  // Guard 2: active organization. We pass the current pathname so the
  // user lands back here after signing in.
  const hdrs = await nextHeaders()
  const nextPath = hdrs.get("x-pathname") ?? "/dashboard"
  await requireOrg({ next: nextPath })

  return <DashboardShell>{children}</DashboardShell>
}
