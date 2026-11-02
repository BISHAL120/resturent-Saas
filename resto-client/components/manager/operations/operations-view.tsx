"use client"

/**
 * Service controls (plan §5.12 landing) — shift checklist, channel
 * pause/resume, ETA override and operating notices. Every override records
 * its reason, owner and storefront impact, and lands in the activity log.
 */
import * as React from "react"

import { CircleCheck, Megaphone, RadioTower, Timer } from "lucide-react"

import { EleraCard } from "@/components/dashboard/elera-shell"
import { Button } from "@/components/ui/button"
import { formatClock } from "@/lib/manager/format"
import { cn } from "@/lib/utils"

import {
  useAddNotice,
  useManagerEvents,
  useManagerOperations,
  useRemoveNotice,
  useSetChannelControl,
  useSetEtaOverride,
} from "../queries/manager"
import { ReasonDialog } from "../orders/reason-dialog"

const CHECKLIST = [
  "Floors set and tables checked",
  "Terminals and printers online",
  "Drawer float counted",
  "Allergen & specials board updated",
  "Guest-entry QR codes scan-test",
]

const CHANNEL_LABELS: Record<string, string> = {
  dine_in: "Dine-in",
  pickup: "Pickup",
  delivery: "Delivery",
}

const CHANNEL_IMPACT: Record<string, string> = {
  dine_in: "Storefront table ordering and waiter entry",
  pickup: "Storefront pickup checkout",
  delivery: "Storefront delivery checkout",
}

const NOTICE_EXPIRY = [
  { label: "End of shift", value: 8 },
  { label: "4 hours", value: 4 },
  { label: "2 hours", value: 2 },
] as const

export function OperationsView() {
  const operations = useManagerOperations()
  const events = useManagerEvents({ entityType: "operations", limit: 10 })
  const setChannel = useSetChannelControl()
  const setEta = useSetEtaOverride()
  const addNotice = useAddNotice()
  const removeNotice = useRemoveNotice()

  const [checklist, setChecklist] = React.useState<Record<string, boolean>>({})
  const [channelToggle, setChannelToggle] = React.useState<{
    channel: string
    open: boolean
  } | null>(null)
  const [etaOpen, setEtaOpen] = React.useState(false)
  const [etaMinutes, setEtaMinutes] = React.useState(15)
  const [noticeOpen, setNoticeOpen] = React.useState(false)
  const [noticeExpiry, setNoticeExpiry] = React.useState<number | null>(4)

  const state = operations.data
  const checkedCount = CHECKLIST.filter((item) => checklist[item]).length

  return (
    <div className="grid gap-4 pt-1 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-4">
        {/* Channel controls */}
        <EleraCard className="p-5">
          <div className="flex items-center gap-2">
            <RadioTower className="size-4 text-muted-foreground" aria-hidden />
            <h2 className="text-[14px] font-semibold tracking-tight">
              Order channels
            </h2>
          </div>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Pausing a channel stops new orders immediately on every storefront
            variant. Reasons are required and audited.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {(state?.channels
              ? (Object.keys(state.channels) as Array<
                  keyof typeof state.channels
                >)
              : (["dine_in", "pickup", "delivery"] as const)
            ).map((channel) => {
              const open = state?.channels[channel] ?? true
              return (
                <div
                  key={channel}
                  className="rounded-xl border border-border bg-muted/40 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium">
                      {CHANNEL_LABELS[channel]}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-medium",
                        open
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
                      )}
                    >
                      {open ? "Accepting orders" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {CHANNEL_IMPACT[channel]}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "mt-3 w-full rounded-lg text-[12px]",
                      open && "text-destructive"
                    )}
                    disabled={setChannel.isPending}
                    onClick={() =>
                      open
                        ? setChannelToggle({ channel, open: false })
                        : setChannel.mutate({
                            channel: channel,
                            open: true,
                            reason: "",
                          })
                    }
                  >
                    {open ? "Pause channel" : "Resume channel"}
                  </Button>
                </div>
              )
            })}
          </div>
        </EleraCard>

        {/* ETA + checklist */}
        <div className="grid gap-4 md:grid-cols-2">
          <EleraCard className="p-5">
            <div className="flex items-center gap-2">
              <Timer className="size-4 text-muted-foreground" aria-hidden />
              <h2 className="text-[14px] font-semibold tracking-tight">
                Prep-time override
              </h2>
            </div>
            <p className="mt-2 text-[13px]">
              {state?.etaOverrideMinutes == null ? (
                <span className="text-muted-foreground">
                  Default estimates in use
                </span>
              ) : (
                <span className="font-medium">
                  +{state.etaOverrideMinutes} minutes added to new orders
                </span>
              )}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-[12px]"
                onClick={() => setEtaOpen(true)}
              >
                {state?.etaOverrideMinutes == null ? "Set override" : "Change"}
              </Button>
              {state?.etaOverrideMinutes != null && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-lg text-[12px]"
                  disabled={setEta.isPending}
                  onClick={() =>
                    setEta.mutate({
                      minutes: null,
                      reason: "Loading back to normal",
                    })
                  }
                >
                  Clear
                </Button>
              )}
            </div>
          </EleraCard>

          <EleraCard className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold tracking-tight">
                Shift checklist
              </h2>
              <span className="text-[12px] text-muted-foreground tabular-nums">
                {checkedCount}/{CHECKLIST.length}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {CHECKLIST.map((item) => (
                <li key={item}>
                  <label className="flex cursor-pointer items-center gap-2.5 text-[12px]">
                    <input
                      type="checkbox"
                      checked={!!checklist[item]}
                      onChange={(event) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item]: event.target.checked,
                        }))
                      }
                      className="size-4 rounded border-border accent-[var(--primary)]"
                    />
                    <span
                      className={cn(
                        checklist[item] && "text-muted-foreground line-through"
                      )}
                    >
                      {item}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Checklist state is in-memory for the demo; durable shift records
              arrive with the team phase.
            </p>
          </EleraCard>
        </div>

        {/* Notices */}
        <EleraCard className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="size-4 text-muted-foreground" aria-hidden />
              <h2 className="text-[14px] font-semibold tracking-tight">
                Operating notices
              </h2>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg text-[12px]"
              onClick={() => setNoticeOpen(true)}
            >
              Post notice
            </Button>
          </div>
          {(state?.notices ?? []).length === 0 ? (
            <p className="mt-3 text-[13px] text-muted-foreground">
              No active notices.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {(state?.notices ?? []).map((notice) => (
                <li
                  key={notice.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5"
                >
                  <div className="text-[13px]">
                    <div>{notice.text}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      Posted {formatClock(notice.at)}
                      {notice.expiresAt
                        ? ` · expires ${formatClock(notice.expiresAt)}`
                        : ""}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-lg text-[12px]"
                    disabled={removeNotice.isPending}
                    onClick={() => removeNotice.mutate(notice.id)}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </EleraCard>
      </div>

      {/* Operations activity */}
      <EleraCard className="h-fit p-5">
        <div className="flex items-center gap-2">
          <CircleCheck className="size-4 text-muted-foreground" aria-hidden />
          <h2 className="text-[14px] font-semibold tracking-tight">
            Recent operations actions
          </h2>
        </div>
        {(events.data ?? []).length === 0 ? (
          <p className="mt-3 text-[13px] text-muted-foreground">
            No operational overrides recorded yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(events.data ?? []).map((event) => (
              <li
                key={event.id}
                className="rounded-xl bg-muted/60 px-3 py-2 text-[12px]"
              >
                <div className="font-medium">{event.action}</div>
                <div className="text-muted-foreground">
                  {event.reference}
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
        <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
          Full audit view lives in Activity log.
        </p>
      </EleraCard>

      {/* Pause channel with reason */}
      <ReasonDialog
        open={channelToggle !== null}
        onOpenChange={(open) => {
          if (!open) setChannelToggle(null)
        }}
        title={`Pause ${channelToggle ? CHANNEL_LABELS[channelToggle.channel] : ""} orders`}
        description="New orders stop immediately; in-flight orders continue."
        placeholder="e.g. kitchen at capacity, equipment down"
        confirmLabel="Pause channel"
        pending={setChannel.isPending}
        onConfirm={(reason) => {
          if (channelToggle) {
            setChannel.mutate({
              channel: channelToggle.channel as
                "dine_in" | "pickup" | "delivery",
              open: false,
              reason,
            })
          }
          setChannelToggle(null)
        }}
      />

      {/* ETA override */}
      <ReasonDialog
        open={etaOpen}
        onOpenChange={setEtaOpen}
        title="Set prep-time override"
        description="Adds minutes to quoted estimates for new orders."
        placeholder="e.g. large party on the grill"
        confirmLabel="Apply override"
        pending={setEta.isPending}
        extra={
          <label className="block text-[12px] font-medium text-foreground">
            Extra minutes
            <input
              type="number"
              min={1}
              max={120}
              value={etaMinutes}
              onChange={(event) =>
                setEtaMinutes(Math.max(1, Number(event.target.value) || 1))
              }
              className="mt-1.5 block h-10 w-28 rounded-xl border border-border bg-card px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        }
        onConfirm={(reason) => {
          setEta.mutate({ minutes: etaMinutes, reason })
          setEtaOpen(false)
        }}
      />

      {/* Post notice */}
      <ReasonDialog
        open={noticeOpen}
        onOpenChange={setNoticeOpen}
        title="Post operating notice"
        description="Internal note for the service team."
        label="Notice"
        placeholder="e.g. Table 7 reserved for a birthday at 8pm"
        confirmLabel="Post notice"
        pending={addNotice.isPending}
        extra={
          <label className="block text-[12px] font-medium text-foreground">
            Expires
            <select
              value={noticeExpiry ?? ""}
              onChange={(event) =>
                setNoticeExpiry(
                  event.target.value ? Number(event.target.value) : null
                )
              }
              className="mt-1.5 block h-10 w-full rounded-xl border border-border bg-card px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {NOTICE_EXPIRY.map((option) => (
                <option key={option.label} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value="">No expiry</option>
            </select>
          </label>
        }
        onConfirm={(text) => {
          addNotice.mutate({
            text,
            expiresAt: noticeExpiry
              ? new Date(Date.now() + noticeExpiry * 3_600_000).toISOString()
              : null,
          })
          setNoticeOpen(false)
        }}
      />
    </div>
  )
}
