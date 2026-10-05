/**
 * Settings — server shell.
 *
 * `?tab=` selects the initial tab so deep links work
 * (/admin/settings?tab=members).
 */
import * as React from "react"

import { prisma } from "@/lib/prisma"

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
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { slug } = await params
  const sp = await searchParams
  const raw = typeof sp.tab === "string" ? sp.tab : undefined
  const tab: Tab = raw && VALID_TABS.has(raw as Tab) ? (raw as Tab) : "organization"

  const org = await prisma.organization.findUnique({
    where: { slug: slug.toLowerCase() },
    select: { name: true, slug: true, timezone: true, defaultCurrency: true },
  })

  return <SettingsClient initialTab={tab} initialOrg={org} />
}
