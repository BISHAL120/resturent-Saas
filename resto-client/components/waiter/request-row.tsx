"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Bell, Droplets, HelpCircle, ReceiptText, Utensils } from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import {
  useUpdateServiceRequest,
  type ServiceRequest,
} from "@/components/dashboard/queries/service-requests"
import { cn } from "@/lib/utils"

const TYPE_META: Record<
  string,
  { label: string; icon: React.ReactNode; tile: string }
> = {
  water: {
    label: "Water",
    icon: <Droplets className="size-4" />,
    tile: "bg-[#1a73e8]/10 text-[#1a73e8]",
  },
  bill: {
    label: "Bill",
    icon: <ReceiptText className="size-4" />,
    tile: "bg-[#fc8019]/10 text-[#fc8019]",
  },
  cutlery: {
    label: "Cutlery",
    icon: <Utensils className="size-4" />,
    tile: "bg-[#982c61]/10 text-[#982c61]",
  },
  help: {
    label: "Help",
    icon: <HelpCircle className="size-4" />,
    tile: "bg-[#e84a4a]/10 text-[#e84a4a]",
  },
  custom: {
    label: "Request",
    icon: <Bell className="size-4" />,
    tile: "bg-muted text-[var(--waiter-muted)]",
  },
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  new: {
    label: "New",
    cls: "bg-[#db7c38]/10 text-[#db7c38]",
  },
  acknowledged: {
    label: "Acknowledged",
    cls: "bg-[#1a73e8]/10 text-[#1a73e8]",
  },
  in_progress: {
    label: "In progress",
    cls: "bg-[#1a73e8]/10 text-[#1a73e8]",
  },
  completed: {
    label: "Completed",
    cls: "bg-[#48c479]/10 text-[#48c479]",
  },
}

/**
 * One guest request with acknowledge/complete actions.
 * Shared by the requests page and the table workspace.
 */
export function RequestRow({
  request,
  tableHref,
}: {
  request: ServiceRequest
  tableHref?: string | null
}) {
  const update = useUpdateServiceRequest()
  const meta = TYPE_META[request.type] ?? TYPE_META.custom!
  const status = STATUS_META[request.status]

  function act(next: ServiceRequest["status"], message: string) {
    update.mutate(
      { id: request.id, status: next },
      {
        onSuccess: () => toast.success(message),
        onError: (e) => toast.error((e as Error).message),
      },
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--waiter-divider)] bg-card p-3.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            meta.tile,
          )}
          aria-hidden
        >
          {meta.icon}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-bold text-[var(--waiter-ink)]">
              {meta.label}
            </span>
            {request.tableLabel &&
              (tableHref ? (
                <Link
                  href={tableHref}
                  className="text-[11px] text-[var(--waiter-muted)] underline-offset-2 hover:text-[#fc8019] hover:underline"
                >
                  {request.tableLabel}
                </Link>
              ) : (
                <span className="text-[11px] text-[var(--waiter-muted)]">
                  {request.tableLabel}
                </span>
              ))}
            {status && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  status.cls,
                )}
              >
                {status.label}
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--waiter-muted)]">
            Waiting <AgeTimer iso={request.createdAt} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:shrink-0">
        {request.status === "new" && (
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => act("acknowledged", "Acknowledged")}
            className="text-[11px] font-bold tracking-[0.08em] text-[#fc8019] uppercase transition-colors hover:text-[#e06d0c] disabled:opacity-50"
          >
            Acknowledge
          </button>
        )}
        {(request.status === "new" ||
          request.status === "acknowledged" ||
          request.status === "in_progress") && (
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => act("completed", "Completed")}
            className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-[#fc8019] px-3 text-[11px] font-bold tracking-[0.08em] text-white uppercase transition-colors hover:bg-[#e06d0c] disabled:opacity-50 sm:flex-none"
          >
            Complete
          </button>
        )}
      </div>
    </div>
  )
}
