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
  billingStatusLabel,
  formatBillingDate,
  planNameFor,
} from "./billing-format"
import { useBillingOverview, useBillingPlans } from "./queries/billing"
import {
  useOrgSettings,
  useUpdateOrgSettings,
} from "./queries/settings"
import {
  useBranches,
  useUpdateBranchProfile,
  type BranchProfile,
} from "./queries/branch"
import {
  WEEKDAY_LABEL,
  WEEKDAY_ORDER,
  type DayHours,
  type OpeningHours,
  type SocialLinks,
  type WeekdayKey,
} from "@/lib/storefront"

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

      <BranchProfileCard />

      <BillingCard />
    </div>
  )
}

const SOCIAL_FIELDS = [
  { key: "website", label: "Website" },
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "whatsapp", label: "WhatsApp" },
] as const

type SocialFieldKey = (typeof SOCIAL_FIELDS)[number]["key"]

function BranchProfileCard() {
  const query = useBranches()

  if (query.isError) {
    return (
      <section className="mt-4 max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="text-sm font-semibold">Branch profile</h2>
        <p className="mt-2 text-xs text-destructive">
          {query.error instanceof Error
            ? query.error.message
            : "Could not load the branch profile."}
        </p>
        <Button
          variant="outline"
          className="mt-3 rounded-xl"
          onClick={() => void query.refetch()}
        >
          Retry
        </Button>
      </section>
    )
  }

  if (query.isPending) {
    return (
      <section className="mt-4 max-w-xl rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Branch profile</h2>
        <div className="mt-3 h-24 animate-pulse rounded-xl bg-muted/40" />
      </section>
    )
  }

  const branch = query.data?.[0]
  if (!branch) return null
  return <BranchProfileForm key={branch.id} branch={branch} />
}

function BranchProfileForm({ branch }: { branch: BranchProfile }) {
  const update = useUpdateBranchProfile()
  const [saved, setSaved] = React.useState(false)
  const [description, setDescription] = React.useState(branch.description ?? "")
  const [address, setAddress] = React.useState(branch.address ?? "")
  const [phone, setPhone] = React.useState(branch.phone ?? "")
  const [email, setEmail] = React.useState(branch.email ?? "")
  const [bannerUrl, setBannerUrl] = React.useState(branch.bannerUrl ?? "")
  const [logoUrl, setLogoUrl] = React.useState(branch.logoUrl ?? "")
  const [socials, setSocials] = React.useState<Record<SocialFieldKey, string>>({
    website: branch.socialLinks.website ?? "",
    instagram: branch.socialLinks.instagram ?? "",
    facebook: branch.socialLinks.facebook ?? "",
    whatsapp: branch.socialLinks.whatsapp ?? "",
  })
  const [hours, setHours] = React.useState<Record<WeekdayKey, DayHours | null>>(
    () => {
      const initial = {} as Record<WeekdayKey, DayHours | null>
      for (const day of WEEKDAY_ORDER) {
        initial[day] = branch.openingHours[day] ?? null
      }
      return initial
    },
  )

  function touch() {
    setSaved(false)
  }

  function setDay(day: WeekdayKey, value: DayHours | null) {
    setHours((current) => ({ ...current, [day]: value }))
    touch()
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const openingHours: OpeningHours = {}
    for (const day of WEEKDAY_ORDER) {
      const value = hours[day]
      if (value) openingHours[day] = value
    }
    const socialLinks: SocialLinks = {}
    for (const field of SOCIAL_FIELDS) {
      const value = socials[field.key].trim()
      if (value) socialLinks[field.key] = value
    }
    update.mutate(
      {
        branchId: branch.id,
        profile: {
          description: description.trim() || null,
          address: address.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          logoUrl: logoUrl.trim() || null,
          bannerUrl: bannerUrl.trim() || null,
          openingHours,
          socialLinks,
        },
      },
      { onSuccess: () => setSaved(true) },
    )
  }

  return (
    <section className="mt-4 max-w-xl rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Branch profile</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {branch.name} · shown on the guest storefront.
          </p>
        </div>
      </div>

      <form className="mt-4 space-y-4" onSubmit={submit}>
        <div>
          <label className="block text-xs font-medium" htmlFor="branch-description">
            Description
          </label>
          <textarea
            id="branch-description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value)
              touch()
            }}
            rows={2}
            className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="branch-address">
            Address
          </label>
          <Input
            id="branch-address"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value)
              touch()
            }}
            className="mt-1 rounded-xl"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium" htmlFor="branch-phone">
              Phone
            </label>
            <Input
              id="branch-phone"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                touch()
              }}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="branch-email">
              Email
            </label>
            <Input
              id="branch-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                touch()
              }}
              className="mt-1 rounded-xl"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium" htmlFor="branch-banner">
              Banner image URL
            </label>
            <Input
              id="branch-banner"
              value={bannerUrl}
              onChange={(event) => {
                setBannerUrl(event.target.value)
                touch()
              }}
              className="mt-1 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-medium" htmlFor="branch-logo">
              Logo image URL
            </label>
            <Input
              id="branch-logo"
              value={logoUrl}
              onChange={(event) => {
                setLogoUrl(event.target.value)
                touch()
              }}
              className="mt-1 rounded-xl"
            />
          </div>
        </div>

        <fieldset>
          <legend className="text-xs font-medium">Opening hours</legend>
          <div className="mt-2 space-y-2">
            {WEEKDAY_ORDER.map((day) => {
              const value = hours[day]
              return (
                <div key={day} className="flex items-center gap-2 text-xs">
                  <span className="w-20 text-muted-foreground">
                    {WEEKDAY_LABEL[day]}
                  </span>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={value !== null}
                      onChange={(event) =>
                        setDay(
                          day,
                          event.target.checked
                            ? { open: "09:00", close: "22:00" }
                            : null,
                        )
                      }
                    />
                    Open
                  </label>
                  <Input
                    type="time"
                    value={value?.open ?? "09:00"}
                    disabled={value === null}
                    aria-label={WEEKDAY_LABEL[day] + " opening time"}
                    onChange={(event) =>
                      setDay(day, { open: event.target.value, close: value?.close ?? "22:00" })
                    }
                    className="h-8 w-28 rounded-lg"
                  />
                  <span className="text-muted-foreground">to</span>
                  <Input
                    type="time"
                    value={value?.close ?? "22:00"}
                    disabled={value === null}
                    aria-label={WEEKDAY_LABEL[day] + " closing time"}
                    onChange={(event) =>
                      setDay(day, { open: value?.open ?? "09:00", close: event.target.value })
                    }
                    className="h-8 w-28 rounded-lg"
                  />
                </div>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-medium">Social links</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((field) => (
              <div key={field.key}>
                <label
                  className="block text-xs text-muted-foreground"
                  htmlFor={"branch-" + field.key}
                >
                  {field.label}
                </label>
                <Input
                  id={"branch-" + field.key}
                  value={socials[field.key]}
                  onChange={(event) => {
                    setSocials((current) => ({
                      ...current,
                      [field.key]: event.target.value,
                    }))
                    touch()
                  }}
                  className="mt-1 rounded-xl"
                />
              </div>
            ))}
          </div>
        </fieldset>

        {update.isError && (
          <p className="text-xs text-destructive">
            {update.error instanceof Error ? update.error.message : "Could not save."}
          </p>
        )}
        {saved && <p className="text-xs text-emerald-600">Branch profile saved.</p>}

        <div className="flex justify-end">
          <Button type="submit" className="rounded-xl" disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save branch profile"}
          </Button>
        </div>
      </form>
    </section>
  )
}

function BillingCard() {
  const billing = useBillingOverview()
  const plans = useBillingPlans()
  const data = billing.data
  const subscription = data?.subscription
  const planName = planNameFor(
    plans.data,
    subscription?.planKey ?? data?.access.planKey,
  )

  return (
    <section className="mt-4 max-w-xl rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Plan &amp; billing</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Plans, checkout and invoices are managed in Billing.
          </p>
        </div>
        <Button variant="outline" size="sm" className="rounded-lg" asChild>
          <Link href="/admin/billing">Billing</Link>
        </Button>
      </div>
      {billing.isError ? (
        <p className="mt-2 text-xs text-destructive">
          {billing.error instanceof Error
            ? billing.error.message
            : "Could not load billing."}
        </p>
      ) : !data || billing.isPending ? (
        <p className="mt-2 text-xs text-muted-foreground">Loading…</p>
      ) : (
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Plan</dt>
            <dd className="font-medium">{planName}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium">
              {billingStatusLabel(data.access.status)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {data.access.status === "trial" ? "Trial ends" : "Renews"}
            </dt>
            <dd className="tabular-nums">
              {formatBillingDate(
                data.access.status === "trial"
                  ? subscription?.trialEndsAt
                  : subscription?.currentPeriodEnd,
              )}
            </dd>
          </div>
          {data.access.status === "cancelled" && (
            <p className="text-xs text-amber-600">
              Cancels at the end of this period.
            </p>
          )}
        </dl>
      )}
    </section>
  )
}