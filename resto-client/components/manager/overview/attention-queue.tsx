"use client"

/** Prioritized manager attention queue — action first, oldest first. */
import Link from "next/link"
import { BellRing, ChefHat, ClipboardList, Receipt, Timer } from "lucide-react"

import { EleraCard } from "@/components/dashboard/elera-shell"
import { EmptyState } from "@/components/dashboard/empty-state"
import type { AttentionItem } from "@/lib/manager/attention"
import { cn } from "@/lib/utils"

const KIND_ICON: Record<AttentionItem["kind"], React.ReactNode> = {
  unaccepted_order: <ClipboardList className="size-4" aria-hidden />,
  late_order: <Timer className="size-4" aria-hidden />,
  ready_awaiting_service: <ChefHat className="size-4" aria-hidden />,
  overdue_call: <BellRing className="size-4" aria-hidden />,
  unassigned_call: <BellRing className="size-4" aria-hidden />,
  bill_requested: <Receipt className="size-4" aria-hidden />,
}

const SEVERITY_TILE: Record<AttentionItem["severity"], string> = {
  critical: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  info: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
}

export function AttentionQueue({
  items,
  loading,
}: {
  items: AttentionItem[]
  loading: boolean
}) {
  return (
    <EleraCard className="flex flex-col">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight">
            Needs attention
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Acceptance, late tickets, ready food and overdue guest calls
          </p>
        </div>
        {items.length > 0 && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            {items.length} open
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 p-5" aria-hidden>
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-12 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ChefHat className="size-5" aria-hidden />}
          title="All clear"
          description="No late tickets, unaccepted orders or overdue calls right now."
        />
      ) : (
        <ul className="divide-y divide-border">
          {items.slice(0, 8).map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-xl",
                    SEVERITY_TILE[item.severity]
                  )}
                  aria-hidden
                >
                  {KIND_ICON[item.kind]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {item.title}
                  </span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {item.detail}
                  </span>
                </span>
                {item.ageMinutes != null && (
                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {item.ageMinutes}m
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </EleraCard>
  )
}
