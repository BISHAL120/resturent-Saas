"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  BellRing,
  Droplets,
  HelpCircle,
  ReceiptText,
  Utensils,
} from "lucide-react"

import { useQueryClient } from "@tanstack/react-query"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { createServiceRequest } from "@/components/dashboard/queries/service-requests"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { qkeys } from "@/lib/api/client"
import { tableIdForLabel } from "@/lib/mock-data/waiter"

import { useOpenRequests, useUpdateServiceRequest } from "./queries/requests"

const TYPE_ICON: Record<string, React.ReactNode> = {
  water: <Droplets className="size-5" />,
  bill: <ReceiptText className="size-5" />,
  cutlery: <Utensils className="size-5" />,
  help: <HelpCircle className="size-5" />,
  custom: <BellRing className="size-5" />,
}

const TYPE_LABEL: Record<string, string> = {
  water: "Water requested",
  bill: "Bill requested",
  cutlery: "Cutlery requested",
  help: "Guest needs help",
  custom: "Guest request",
}

let simulatedOnce = false

/**
 * One-shot demo call so the dialog can be seen without a real guest app:
 * ~8s after the waiter area mounts, "Table 4 is calling".
 */
function useSimulatedGuestCall() {
  const qc = useQueryClient()
  React.useEffect(() => {
    if (simulatedOnce) return
    simulatedOnce = true
    // No cleanup: under StrictMode the remount would otherwise cancel the
    // only demo call. A single stray timer after unmount is harmless.
    setTimeout(() => {
      createServiceRequest({
        tableLabel: "Table 4",
        type: "help",
        priority: "high",
        notes: "Guest at Table 4 is calling for a waiter",
      })
      qc.invalidateQueries({ queryKey: qkeys.serviceRequests.list() })
    }, 8_000)
  }, [qc])
}

/**
 * Guest-call alerts — shadcn Dialog that pops over the dashboard when a new
 * request arrives, showing the table number. Calls already open at first
 * load are ignored (no spam on reload); queued calls show one at a time
 * with a "+N more" tally.
 */
export function WaiterCallDialog() {
  useSimulatedGuestCall()
  const { items, isLoading } = useOpenRequests()
  const update = useUpdateServiceRequest()

  const seenRef = React.useRef<Set<string> | null>(null)
  const [queue, setQueue] = React.useState<string[]>([])
  const [dismissed, setDismissed] = React.useState<string[]>([])

  const current = React.useMemo(
    () => items.filter((r) => r.status === "new"),
    [items],
  )

  React.useEffect(() => {
    // Wait for the first data before snapshotting — otherwise the initial
    // empty state would make every already-waiting call look "fresh".
    if (isLoading) return
    const ids = new Set(current.map((r) => r.id))
    if (seenRef.current === null) {
      // Snapshot on first load: don't alert for calls that were already open.
      seenRef.current = ids
      return
    }
    const fresh = current.filter((r) => !seenRef.current!.has(r.id))
    if (fresh.length > 0) {
      for (const r of fresh) seenRef.current!.add(r.id)
      setQueue((prev) =>
        [...new Set([...prev, ...fresh.map((r) => r.id)])].slice(-4),
      )
    }
  }, [current, isLoading])

  const byId = React.useMemo(
    () => new Map(current.map((r) => [r.id, r])),
    [current],
  )

  const dismiss = React.useCallback((id: string) => {
    setDismissed((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }, [])

  const pending = queue.filter((id) => byId.has(id) && !dismissed.includes(id))
  const call = pending[0] ? byId.get(pending[0]) : undefined
  const more = pending.length - 1

  if (!call) return null

  const tableId = tableIdForLabel(call.tableLabel)

  function acknowledge(id: string) {
    update.mutate(
      { id, status: "acknowledged" },
      {
        onSuccess: () => {
          dismiss(id)
          toast.success(`${call?.tableLabel ?? "Guest call"} acknowledged`)
        },
        onError: (e) => toast.error((e as Error).message),
      },
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss(call.id)
      }}
    >
      <DialogContent className="waiter-scope w-full gap-0 rounded-[20px] p-5 text-center sm:max-w-sm">
        <div
          className="mx-auto grid size-12 place-items-center rounded-full bg-[#fc8019] text-white"
          aria-hidden
        >
          {TYPE_ICON[call.type] ?? TYPE_ICON.custom}
        </div>

        <DialogHeader className="items-center gap-1">
          <DialogTitle className="text-[20px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
            {call.tableLabel} is calling
          </DialogTitle>
          <DialogDescription className="text-[12px] text-[var(--waiter-muted)]">
            {TYPE_LABEL[call.type] ?? "Guest request"} · waiting{" "}
            <AgeTimer iso={call.createdAt} />
          </DialogDescription>
        </DialogHeader>

        {more > 0 && (
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#fc8019] uppercase">
            +{more} more call{more === 1 ? "" : "s"} waiting
          </p>
        )}

        <div className="mt-1 flex items-center gap-2">
          <Button
            variant="outline"
            className="h-11 flex-1 rounded-xl text-[11px] font-extrabold tracking-[0.08em] uppercase"
            disabled={update.isPending}
            onClick={() => acknowledge(call.id)}
          >
            Acknowledge
          </Button>
          {tableId && (
            <Button
              asChild
              className="h-11 flex-1 rounded-xl text-[11px] font-extrabold tracking-[0.08em] uppercase"
            >
              <Link
                href={`/waiter/table/${tableId}`}
                onClick={() => dismiss(call.id)}
              >
                View table
              </Link>
            </Button>
          )}
        </div>

        <p className="text-[10px] text-[var(--waiter-muted)]">
          Dismissing keeps the call in Guest calls.
        </p>
      </DialogContent>
    </Dialog>
  )
}
