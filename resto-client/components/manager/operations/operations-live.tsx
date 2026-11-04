"use client"

/**
 * Manager service controls — accepting orders, ETA override and a service notice.
 */
import * as React from "react"

import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import {
  useManagerOperations,
  useUpdateManagerOperations,
  type ManagerBranch,
} from "../queries/live"

export function OperationsLive() {
  const query = useManagerOperations()

  if (query.isError) {
    return (
      <div className="space-y-3">
        <PageHeader title="Service controls" subtitle="Ordering, ETA and guest notice." />
        <p className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "Could not load controls."}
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

  return <OperationsForm key={query.data.id} branch={query.data} />
}

function OperationsForm({ branch }: { branch: ManagerBranch }) {
  const update = useUpdateManagerOperations()
  const [accepting, setAccepting] = React.useState(branch.acceptingOrders)
  const [eta, setEta] = React.useState(
    branch.etaOverrideMinutes === null ? "" : String(branch.etaOverrideMinutes),
  )
  const [notice, setNotice] = React.useState(branch.notice ?? "")
  const [noticeUntil, setNoticeUntil] = React.useState(
    branch.noticeUntil ? branch.noticeUntil.slice(0, 16) : "",
  )
  const [saved, setSaved] = React.useState(false)

  const etaValue = eta.trim() === "" ? null : Number.parseInt(eta, 10)
  const etaValid = etaValue === null || (Number.isInteger(etaValue) && etaValue >= 0 && etaValue <= 240)

  return (
    <div>
      <PageHeader
        title="Service controls"
        subtitle="Applies to the restaurant's default branch."
      />

      <form
        className="max-w-xl space-y-4 rounded-2xl border border-border bg-card p-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!etaValid) return
          update.mutate(
            {
              acceptingOrders: accepting,
              etaOverrideMinutes: etaValue,
              notice: notice.trim() ? notice.trim() : null,
              noticeUntil: noticeUntil
                ? new Date(noticeUntil).toISOString()
                : null,
            },
            { onSuccess: () => setSaved(true) },
          )
        }}
      >
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={accepting}
            onChange={(event) => {
              setAccepting(event.target.checked)
              setSaved(false)
            }}
            className="mt-0.5"
          />
          <span>
            <span className="block text-sm font-medium">Accepting orders</span>
            <span className="block text-xs text-muted-foreground">
              Turn off to pause new guest and waiter orders.
            </span>
          </span>
        </label>

        <div>
          <label className="block text-xs font-medium" htmlFor="eta">
            ETA override (minutes, optional)
          </label>
          <Input
            id="eta"
            type="number"
            min={0}
            max={240}
            value={eta}
            onChange={(event) => {
              setEta(event.target.value)
              setSaved(false)
            }}
            placeholder="Leave blank for the normal estimate"
            className="mt-1 rounded-xl"
          />
          {!etaValid && (
            <p className="mt-1 text-xs text-destructive">Use a whole number from 0 to 240.</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="notice">
            Service notice
          </label>
          <textarea
            id="notice"
            value={notice}
            onChange={(event) => {
              setNotice(event.target.value)
              setSaved(false)
            }}
            rows={3}
            maxLength={500}
            placeholder="Kitchen closes at 22:30"
            className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium" htmlFor="notice-until">
            Notice ends at (optional)
          </label>
          <Input
            id="notice-until"
            type="datetime-local"
            value={noticeUntil}
            onChange={(event) => {
              setNoticeUntil(event.target.value)
              setSaved(false)
            }}
            className="mt-1 rounded-xl text-xs"
          />
        </div>

        {update.isError && (
          <p className="text-xs text-destructive">
            {update.error instanceof Error ? update.error.message : "Could not save."}
          </p>
        )}
        {saved && <p className="text-xs text-emerald-600">Service controls updated.</p>}

        <div className="flex justify-end">
          <Button type="submit" className="rounded-xl" disabled={update.isPending || !etaValid}>
            {update.isPending ? "Saving…" : "Save controls"}
          </Button>
        </div>
      </form>
    </div>
  )
}
