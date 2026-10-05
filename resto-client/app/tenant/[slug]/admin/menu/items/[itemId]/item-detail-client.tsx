/**
 * Menu item detail — server-rendered header, client-rendered tabs.
 *
 * Tabs: Overview (image, prices, allergens, flags), Modifier groups,
 * Availability.
 */
"use client"

import * as React from "react"

import { toast } from "sonner"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  useMenuItem,
  useToggleAvailability,
  useUpdateMenuItem,
  type MenuItem,
} from "@/components/dashboard/queries/menu"

function formatMoney(minor: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(minor / 100)
  } catch {
    return `$${(minor / 100).toFixed(2)}`
  }
}

const STATIONS: MenuItem["station"][] = [
  "kitchen",
  "grill",
  "cold",
  "bar",
  "dessert",
]

export function MenuItemDetailClient({ itemId }: { itemId: string }) {
  const item = useMenuItem(itemId)
  const toggle = useToggleAvailability()
  const update = useUpdateMenuItem()

  if (item.isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-48 rounded bg-muted animate-pulse" />
        <div className="h-32 rounded-2xl bg-muted animate-pulse" />
      </div>
    )
  }
  if (item.isError || !item.data) {
    return (
      <EmptyState
        title="Item not found"
        description="The menu item may have been deleted. Go back to the menu list."
        action={
          <Button asChild className="rounded-xl">
            <a href="/admin/menu">← All items</a>
          </Button>
        }
      />
    )
  }

  const i = item.data

  return (
    <div className="space-y-4">
      <PageHeader
        title={i.name}
        subtitle={`${i.sku} · ${i.category?.name ?? "—"} · ${i.station}`}
        actions={
          <Button asChild variant="ghost" className="rounded-xl">
            <a href="/admin/menu">← All items</a>
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4">
        {/* Image + quick facts */}
        <div className="rounded-2xl bg-card border border-border p-4 space-y-3 self-start">
          {i.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={i.imageUrl}
              alt=""
              className="w-full aspect-square object-cover rounded-xl bg-muted"
            />
          ) : (
            <div className="w-full aspect-square rounded-xl bg-muted grid place-items-center text-muted-foreground text-[14px] font-medium">
              No image
            </div>
          )}

          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Base price
            </div>
            <div className="text-[20px] font-semibold tabular-nums mt-0.5">
              {formatMoney(i.basePrice)}
            </div>
          </div>

          <Separator />

          <div className="space-y-1.5 text-[12px]">
            <Row label="Visibility" value={i.visibility} />
            <Row label="Station" value={i.station} />
            <Row label="Prep time" value={`${i.prepMinutes} min`} />
            <Row label="Tax category" value={i.taxCategory} />
            <Row label="Position" value={String(i.position)} />
            <Row
              label="Schedule"
              value={
                i.scheduleStart || i.scheduleEnd
                  ? `${i.scheduleStart?.slice(0, 16) ?? "—"} → ${i.scheduleEnd?.slice(0, 16) ?? "—"}`
                  : "always"
              }
            />
          </div>

          <Separator />

          {/* Availability toggle */}
          <button
            type="button"
            onClick={() =>
              toggle.mutate(
                { itemId: i.id, isSoldOut: !i.isSoldOut },
                {
                  onError: (e) => toast.error((e as Error).message),
                  // Use the mutation variables — the mock mutates the shared
                  // object in place, so `i.isSoldOut` already holds the new
                  // value by the time onSuccess runs.
                  onSuccess: (_data, vars) =>
                    toast.success(
                      vars.isSoldOut ? "Marked sold out" : "Marked available",
                    ),
                },
              )
            }
            disabled={toggle.isPending}
            className="w-full rounded-xl border border-border h-10 text-[12px] font-medium hover:bg-muted transition-colors"
          >
            {i.isSoldOut ? "✓ Mark available" : "✕ Mark sold out"}
          </button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="rounded-xl">
            <TabsTrigger value="overview" className="rounded-lg">
              Overview
            </TabsTrigger>
            <TabsTrigger value="modifiers" className="rounded-lg">
              Modifiers ({i.modifierGroups.length})
            </TabsTrigger>
            <TabsTrigger value="allergens" className="rounded-lg">
              Allergens ({i.allergens.length})
            </TabsTrigger>
            <TabsTrigger value="edit" className="rounded-lg">
              Edit
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <section className="rounded-2xl bg-card border border-border p-4">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Description
              </div>
              <p className="text-[13px] mt-1 leading-relaxed">
                {i.description ?? (
                  <span className="text-muted-foreground">No description yet.</span>
                )}
              </p>
            </section>

            <section className="rounded-2xl bg-card border border-border p-4">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">
                Channel prices
              </div>
              {i.prices.length === 0 ? (
                <div className="text-[12px] text-muted-foreground">
                  No channel-specific prices — fallback to base price.
                </div>
              ) : (
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="font-medium py-1">Channel</th>
                      <th className="font-medium py-1 text-right">Amount</th>
                      <th className="font-medium py-1 text-right">
                        Effective
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {i.prices.map((p) => (
                      <tr key={p.id} className="border-t border-border">
                        <td className="py-1.5 font-medium">{p.channel}</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {formatMoney(p.amount, p.currency)}
                        </td>
                        <td className="py-1.5 text-right text-muted-foreground">
                          {p.effectiveFrom?.slice(0, 10) ?? "—"} →{" "}
                          {p.effectiveTo?.slice(0, 10) ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-2xl bg-card border border-border p-4">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">
                Flags
              </div>
              <div className="flex flex-wrap gap-2">
                <Flag
                  on={i.isFeatured}
                  label="Featured"
                  tone="amber"
                />
                <Flag on={i.isPopular} label="Popular" tone="sky" />
                <Flag on={i.isSoldOut} label="Sold out" tone="rose" />
                <Flag
                  on={i.visibility === "visible"}
                  label="Visible"
                  tone="emerald"
                />
              </div>
            </section>
          </TabsContent>

          <TabsContent value="modifiers" className="space-y-3">
            {i.modifierGroups.length === 0 ? (
              <EmptyState
                title="No modifier groups"
                description="Create modifier groups from the menu admin to attach to this item."
              />
            ) : (
              i.modifierGroups.map((mg) => (
                <div
                  key={mg.modifierGroup.id}
                  className="rounded-2xl bg-card border border-border p-4 space-y-2"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium text-[13px]">
                      {mg.modifierGroup.name}
                    </span>
                    {mg.modifierGroup.isRequired && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200">
                        Required
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground ml-auto tabular-nums">
                      pick {mg.modifierGroup.minSelect}–{mg.modifierGroup.maxSelect}
                    </span>
                  </div>
                  <ul className="text-[12px] space-y-1">
                    {mg.modifierGroup.options.map((opt) => (
                      <li
                        key={opt.id}
                        className="flex items-center justify-between"
                      >
                        <span
                          className={
                            opt.isAvailable
                              ? "text-foreground"
                              : "text-muted-foreground line-through"
                          }
                        >
                          {opt.name}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {opt.priceDelta > 0
                            ? `+${formatMoney(opt.priceDelta)}`
                            : opt.priceDelta < 0
                            ? formatMoney(opt.priceDelta)
                            : "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="allergens" className="space-y-2">
            {i.allergens.length === 0 ? (
              <EmptyState
                title="No allergens listed"
                description="This item does not declare any allergens."
              />
            ) : (
              <ul className="rounded-2xl bg-card border border-border divide-y divide-border">
                {i.allergens.map((a) => (
                  <li
                    key={a.allergen.id}
                    className="px-4 py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium text-[13px]">
                        {a.allergen.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {a.allergen.code}
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {a.allergen.severity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="edit" className="space-y-3">
            <EditForm
              item={i}
              saving={update.isPending}
              onSave={(patch) =>
                update.mutate(
                  { itemId: i.id, patch },
                  {
                    onSuccess: () => toast.success("Saved"),
                    onError: (e) => toast.error((e as Error).message),
                  },
                )
              }
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium capitalize">{value}</span>
    </div>
  )
}

function Flag({
  on,
  label,
  tone,
}: {
  on: boolean
  label: string
  tone: "amber" | "sky" | "rose" | "emerald"
}) {
  const tones: Record<typeof tone, string> = {
    amber: on
      ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200"
      : "bg-muted text-muted-foreground",
    sky: on
      ? "bg-sky-100 text-sky-900 dark:bg-sky-900/30 dark:text-sky-200"
      : "bg-muted text-muted-foreground",
    rose: on
      ? "bg-rose-100 text-rose-900 dark:bg-rose-900/30 dark:text-rose-200"
      : "bg-muted text-muted-foreground",
    emerald: on
      ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200"
      : "bg-muted text-muted-foreground",
  }
  return (
    <span
      className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${tones[tone]}`}
    >
      {on ? "✓" : "·"} {label}
    </span>
  )
}

function EditForm({
  item,
  saving,
  onSave,
}: {
  item: MenuItem
  saving: boolean
  onSave: (
    patch: Partial<
      Pick<
        MenuItem,
        | "name"
        | "description"
        | "prepMinutes"
        | "station"
        | "visibility"
        | "isFeatured"
        | "isPopular"
      >
    >,
  ) => void
}) {
  const [name, setName] = React.useState(item.name)
  const [description, setDescription] = React.useState(item.description ?? "")
  const [prepMinutes, setPrepMinutes] = React.useState(String(item.prepMinutes))
  const [station, setStation] = React.useState<MenuItem["station"]>(item.station)
  const [visibility, setVisibility] = React.useState<MenuItem["visibility"]>(
    item.visibility,
  )
  const [isFeatured, setIsFeatured] = React.useState(item.isFeatured)
  const [isPopular, setIsPopular] = React.useState(item.isPopular)

  // Re-seed when the underlying item object changes (after a save) using
  // React's "adjust state during render" pattern — no effect needed.
  const [prevItem, setPrevItem] = React.useState(item)
  if (prevItem !== item) {
    setPrevItem(item)
    setName(item.name)
    setDescription(item.description ?? "")
    setPrepMinutes(String(item.prepMinutes))
    setStation(item.station)
    setVisibility(item.visibility)
    setIsFeatured(item.isFeatured)
    setIsPopular(item.isPopular)
  }

  return (
    <form
      className="rounded-2xl bg-card border border-border p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({
          name: name.trim() || item.name,
          description: description.trim() || null,
          prepMinutes: Number.isFinite(Number.parseInt(prepMinutes, 10))
            ? Number.parseInt(prepMinutes, 10)
            : item.prepMinutes,
          station,
          visibility,
          isFeatured,
          isPopular,
        })
      }}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Name">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl"
          />
        </Field>
        <Field label="Prep minutes">
          <Input
            type="number"
            min={0}
            value={prepMinutes}
            onChange={(e) => setPrepMinutes(e.target.value)}
            className="rounded-xl"
          />
        </Field>
        <Field label="Station">
          <select
            value={station}
            onChange={(e) => setStation(e.target.value as MenuItem["station"])}
            className="h-9 rounded-xl border border-border bg-card px-2 text-[12px]"
          >
            {STATIONS.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Visibility">
          <select
            value={visibility}
            onChange={(e) =>
              setVisibility(e.target.value as MenuItem["visibility"])
            }
            className="h-9 rounded-xl border border-border bg-card px-2 text-[12px]"
          >
            <option value="visible">visible</option>
            <option value="hidden">hidden</option>
            <option value="scheduled">scheduled</option>
          </select>
        </Field>
      </div>

      <Field label="Description">
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full rounded-xl border border-border bg-card px-3 py-2 text-[12px]"
        />
      </Field>

      <div className="flex items-center gap-4 text-[12px]">
        <CheckField
          label="Featured"
          checked={isFeatured}
          onChange={setIsFeatured}
        />
        <CheckField
          label="Popular"
          checked={isPopular}
          onChange={setIsPopular}
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="rounded-xl">
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}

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

function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {label}
    </label>
  )
}
