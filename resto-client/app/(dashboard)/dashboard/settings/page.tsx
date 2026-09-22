/**
 * Settings — server shell.
 *
 * `?tab=` selects the initial tab so deep links work
 * (/dashboard/settings?tab=members).
 */
import * as React from "react"

import { SettingsClient, type Tab } from "./settings-client"

export const dynamic = "force-dynamic"

const VALID_TABS = new Set<Tab>([
  "organization",
  "branch",
  "members",
  "invitations",
  "audit",
])

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const raw = typeof sp.tab === "string" ? sp.tab : undefined
  const tab: Tab = raw && VALID_TABS.has(raw as Tab) ? (raw as Tab) : "organization"
  return <SettingsClient initialTab={tab} />
}
