"use client"

/**
 * Admin settings — workspace profile. Roles and access live in Staff roles.
 */
import * as React from "react"

import Link from "next/link"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  useOrgBilling,
  useOrgSettings,
  useUpdateOrgSettings,
} from "./queries/settings"

export function SettingsLive() {
  const query = useOrgSettings()

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Settings" subtitle="Workspace profile." />
        <p className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "Could not load settings."}
        </p>
        <Button variant="outline" className="rounded-xl" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  if (!query.data) {
    return <div className="h-48 animate-pulse rounded-2xl border border-border bg-muted/30" />
  }

  return <SettingsForm key={query.data.id} settings={query.data} />
}

function SettingsForm({ settings }: { settings: NonNullable<ReturnType<typeof useOrgSettings>["data"]> }) {
  const update = useUpdateOrgSettings()
  const [name, setName] = React.useState(settings.name)
  const [timezone, setTimezone] = React.useState(settings.timezone)
  const [currency, setCurrency] = React.useState<"USD" | "BDT">(settings.defaultCurrency)
  const [saved, setSaved] = React.useState(false)

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Workspace profile. Team access is managed in Staff roles."
        actions={
          <Button variant="outline" className="rounded-xl" asChild>
            <Link href="/admin/roles">Staff roles</Link>
          </Button>
        }
      />

      <form
        className="max-w-xl space-y-4 rounded-2xl border border-border bg-card p-5"
        onSubmit={(event) => {
          event.preventDefault()
          update.mutate(
            { name: name.trim(), timezone: timezone.trim(), defaultCurrency: currency },
            { onSuccess: () => setSaved(true) },
          )
        }}
      >
        <div>
          <label className="block text-xs font-medium" htmlFor="org-name">
            Workspace name
          </label>
          <Input
            id="org-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setSaved(false)
            }}
            className="mt-1 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="org-slug">
            Workspace URL
          </label>
          <Input
            id="org-slug"
            value={settings.slug}
            disabled
            className="mt-1 rounded-xl font-mono"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium" htmlFor="org-timezone">
              Timezone
            </label>
            <Input
              id="org-timezone"
              value={timezone}
              onChange={(event) => {
                setTimezone(event.target.value)
                setSaved(false)
              }}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="org-currency">
              Currency
            </label>
            <select
              id="org-currency"
              value={currency}
              onChange={(event) => {
                setCurrency(event.target.value as "USD" | "BDT")
                setSaved(false)
              }}
              className="mt-1 h-9 w-full rounded-xl border border-border bg-card px-2 text-sm"
            >
              <option value="USD">USD</option>
              <option value="BDT">BDT</option>
            </select>
          </div>
        </div>

        {update.isError && (
          <p className="text-xs text-destructive">
            {update.error instanceof Error ? update.error.message : "Could not save."}
          </p>
        )}
        {saved && <p className="text-xs text-emerald-600">Settings saved.</p>}

        <div className="flex justify-end">
          <Button
            type="submit"
            className="rounded-xl"
            disabled={update.isPending || name.trim() === "" || timezone.trim() === ""}
          >
            {update.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      <BillingCard />
    </div>
  )
}

function BillingCard() {
  const billing = useOrgBilling()
  const data = billing.data

  return (
    <section className="mt-4 max-w-xl rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">Plan &amp; billing</h2>
      {billing.isError ? (
        <p className="mt-2 text-xs text-destructive">
          {billing.error instanceof Error ? billing.error.message : "Could not load billing."}
        </p>
      ) : !data || billing.isPending ? (
        <p className="mt-2 text-xs text-muted-foreground">Loading…</p>
      ) : (
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Plan</dt>
            <dd className="font-medium capitalize">{data.plan ?? "—"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium capitalize">{data.status ?? "—"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {data.status === "trialing" ? "Trial ends" : "Renews"}
            </dt>
            <dd className="tabular-nums">
              {(data.status === "trialing" ? data.trialEnd : data.periodEnd)?.slice(0, 10) ?? "—"}
            </dd>
          </div>
          {data.cancelAtPeriodEnd && (
            <p className="text-xs text-amber-600">Cancels at the end of this period.</p>
          )}
        </dl>
      )}
    </section>
  )
}