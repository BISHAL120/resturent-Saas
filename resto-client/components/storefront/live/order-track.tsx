"use client"

/**
 * Guest order tracking — timeline, items and service calls.
 */
import * as React from "react"

import Link from "next/link"
import { useParams } from "next/navigation"

import { EmptyState } from "@/components/dashboard/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/format"

import { useCallWaiter, useTrackedOrder } from "./queries"
import { tokenFor } from "./storage"

const CALLS = [
  { type: "water", label: "Water" },
  { type: "cutlery", label: "Cutlery" },
  { type: "assistance", label: "Assistance" },
  { type: "bill", label: "Bill" },
] as const

const STEP_LABELS: Record<string, string> = {
  placed: "Order placed",
  accepted: "Kitchen accepted",
  ready: "Ready",
  served: "Served",
  completed: "Completed",
}

export function OrderTrack() {
  const params = useParams<{ reference: string }>()
  const reference = params?.reference ?? ""
  const [token, setToken] = React.useState<string | null>(null)
  const [called, setCalled] = React.useState<string | null>(null)

  React.useEffect(() => {
    setToken(tokenFor(reference))
  }, [reference])

  const query = useTrackedOrder(reference, token)
  const call = useCallWaiter(reference, token)

  if (token === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-sm text-muted-foreground">
        Loading order…
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 space-y-3">
        <EmptyState
          title="Order not found on this device"
          description="Tracking requires the token created with the order. Open it from the device used to place it."
        />
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href="/orders">My orders</Link>
        </Button>
      </div>
    )
  }

  if (!query.data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/30" />
      </div>
    )
  }

  const { order, tableLabel, timeline } = query.data
  const currency = order.currency

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 space-y-5">
      <header>
        <Link href="/" className="text-xs text-muted-foreground hover:underline">
          ← Back to menu
        </Link>
        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Order {order.publicReference}</h1>
          <Badge variant="outline" className="capitalize">
            {order.status}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {tableLabel ?? "Takeaway"} · {formatMoney(order.totalMinor, currency)}
        </p>
      </header>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold">Progress</h2>
        <ol className="space-y-2">
          {timeline.map((step) => (
            <li key={step.key} className="flex items-center justify-between gap-3 text-sm">
              <span className={step.done ? "font-medium" : "text-muted-foreground"}>
                {step.done ? "✓" : "○"} {STEP_LABELS[step.key] ?? step.key}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {step.at ? step.at.slice(11, 16) : "—"}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-border bg-card divide-y divide-border">
        {order.items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>
              <span className="tabular-nums">{item.quantity}×</span> {item.nameSnapshot}
            </span>
            <span className="tabular-nums">{formatMoney(item.lineTotalMinor, currency)}</span>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Need something?</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Call a member of staff to your table.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CALLS.map((option) => (
            <Button
              key={option.type}
              size="sm"
              variant="outline"
              className="h-8 rounded-lg text-xs"
              disabled={call.isPending}
              onClick={() =>
                call.mutate(
                  { type: option.type },
                  { onSuccess: () => setCalled(option.label) },
                )
              }
            >
              {option.label}
            </Button>
          ))}
        </div>
        {called && (
          <p className="mt-2 text-xs text-emerald-600">
            A member of staff has been notified ({called}).
          </p>
        )}
        {call.isError && (
          <p className="mt-2 text-xs text-destructive">
            {call.error instanceof Error ? call.error.message : "Could not call staff."}
          </p>
        )}
      </section>
    </div>
  )
}
