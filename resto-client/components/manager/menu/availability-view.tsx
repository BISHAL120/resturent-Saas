"use client"

/**
 * Availability management (plan §5.7 child) — temporarily mark items sold
 * out or restore them with a reason, an optional auto-restore window and an
 * audit trail. Changes affect both storefront variants and waiter ordering.
 */
import * as React from "react"

import { CircleCheck, CircleSlash, History } from "lucide-react"

import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import {
  useMenuItems,
  type MenuItem,
} from "@/components/dashboard/queries/menu"
import { Button } from "@/components/ui/button"
import { formatClock } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import {
  useManagerEvents,
  useManagerToggleAvailability,
} from "../queries/manager"
import { ReasonDialog } from "../orders/reason-dialog"

const EXPIRY_OPTIONS = [
  { label: "No auto-restore", value: null },
  { label: "1 hour", value: 1 },
  { label: "4 hours", value: 4 },
  { label: "Rest of day (12h)", value: 12 },
] as const

export function AvailabilityView() {
  const items = useMenuItems()
  const toggle = useManagerToggleAvailability()
  const events = useManagerEvents({ entityType: "menu_item", limit: 12 })

  const [soldOutFor, setSoldOutFor] = React.useState<MenuItem | null>(null)
  const [restoreFor, setRestoreFor] = React.useState<MenuItem | null>(null)
  const [expiryHours, setExpiryHours] = React.useState<number | null>(null)
  const [search, setSearch] = React.useState("")

  const all = items.data?.items ?? []
  const filtered = all.filter(
    (item) =>
      !search.trim() ||
      item.name.toLowerCase().includes(search.trim().toLowerCase())
  )

  return (
    <div className="grid gap-4 pt-1 xl:grid-cols-[1.7fr_1fr]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-muted-foreground">
            Sold-out items disappear from both storefronts and waiter ordering.
            Every change is logged with a reason.
          </p>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search dishes…"
            className="h-9 w-full max-w-[240px] rounded-xl border border-border bg-card px-3 text-[13px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {items.isLoading ? (
          <div className="space-y-2" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-14 animate-pulse rounded-2xl bg-muted"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EleraCard>
            <EmptyState
              title="No items match"
              description="Try a different search term."
            />
          </EleraCard>
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium">{item.name}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-medium",
                        item.isSoldOut
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                      )}
                    >
                      {item.isSoldOut ? "Sold out" : "Available"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted-foreground">
                    {item.category?.name ?? "Uncategorized"} ·{" "}
                    <span className="capitalize">{item.station}</span>
                  </div>
                </div>
                {item.isSoldOut ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg text-[12px]"
                    onClick={() => setRestoreFor(item)}
                  >
                    <CircleCheck className="size-3.5" aria-hidden />
                    Restore
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg text-[12px] text-destructive"
                    onClick={() => {
                      setExpiryHours(null)
                      setSoldOutFor(item)
                    }}
                  >
                    <CircleSlash className="size-3.5" aria-hidden />
                    Mark sold out
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <EleraCard className="h-fit p-5">
        <div className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-[14px] font-semibold tracking-tight">
            Recent availability changes
          </h2>
        </div>
        {(events.data ?? []).length === 0 ? (
          <p className="mt-3 text-[13px] text-muted-foreground">
            No changes recorded yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(events.data ?? []).map((event) => (
              <li
                key={event.id}
                className="rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
              >
                <div className="font-medium">{event.reference}</div>
                <div className="text-muted-foreground">
                  {event.action === "menu.sold_out" ? "Sold out" : "Restored"}
                  {event.reason ? ` · ${event.reason}` : ""} ·{" "}
                  {formatClock(event.at)}
                </div>
                {event.detail && (
                  <div className="text-[11px] text-muted-foreground">
                    {event.detail}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </EleraCard>

      {/* Mark sold out with reason + auto-restore window */}
      <ReasonDialog
        open={soldOutFor !== null}
        onOpenChange={(open) => {
          if (!open) setSoldOutFor(null)
        }}
        title="Mark item sold out"
        description={soldOutFor?.name}
        placeholder="e.g. ingredient short-shipped, equipment down"
        confirmLabel="Mark sold out"
        pending={toggle.isPending}
        extra={
          <label className="block text-[12px] font-medium text-foreground">
            Auto-restore
            <select
              value={expiryHours ?? ""}
              onChange={(event) =>
                setExpiryHours(
                  event.target.value ? Number(event.target.value) : null
                )
              }
              className="mt-1.5 block h-10 w-full rounded-xl border border-border bg-card px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.label} value={option.value ?? ""}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        }
        onConfirm={(reason) => {
          if (soldOutFor) {
            toggle.mutate({
              itemId: soldOutFor.id,
              name: soldOutFor.name,
              isSoldOut: true,
              reason,
              expiryHours,
            })
          }
          setSoldOutFor(null)
        }}
      />

      {/* Restore */}
      <ReasonDialog
        open={restoreFor !== null}
        onOpenChange={(open) => {
          if (!open) setRestoreFor(null)
        }}
        title="Restore availability"
        description={restoreFor?.name}
        placeholder="e.g. new delivery received"
        confirmLabel="Restore"
        pending={toggle.isPending}
        onConfirm={(reason) => {
          if (restoreFor) {
            toggle.mutate({
              itemId: restoreFor.id,
              name: restoreFor.name,
              isSoldOut: false,
              reason,
            })
          }
          setRestoreFor(null)
        }}
      />
    </div>
  )
}
