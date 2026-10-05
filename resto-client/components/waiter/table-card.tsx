import Link from "next/link"
import { Users } from "lucide-react"

import { AgeTimer } from "@/components/dashboard/age-timer"
import { cn } from "@/lib/utils"

import { formatMoney } from "./format"
import type { FloorTable, TableFloorState } from "./queries/floor"

const TABLE_STATE_META: Record<
  TableFloorState,
  { label: string; dot: string; chip: string }
> = {
  available: {
    label: "Available",
    dot: "bg-[#48c479]",
    chip: "bg-[#48c479]/10 text-[#48c479]",
  },
  seated: {
    label: "Seated",
    dot: "bg-[#fc8019]",
    chip: "bg-[#fc8019]/10 text-[#e06d0c] dark:text-[#fc8019]",
  },
  bill: {
    label: "Bill due",
    dot: "bg-[#db7c38]",
    chip: "bg-[#db7c38]/10 text-[#db7c38]",
  },
  reserved: {
    label: "Reserved",
    dot: "bg-[var(--waiter-muted)]",
    chip: "bg-muted text-[var(--waiter-muted)]",
  },
}

/**
 * Floor table tile — Swiggy card grammar: heavy name, status chip, dashed
 * footer with the orange call-to-action. Touch target for the ordering flow.
 */
export function TableCard({
  table,
  index = 0,
}: {
  table: FloorTable
  index?: number
}) {
  const meta = TABLE_STATE_META[table.state]
  const seated = table.state === "seated" || table.state === "bill"

  const footer = table.totalMinor > 0
    ? `${formatMoney(table.totalMinor)} · View order`
    : seated
      ? "Start order"
      : table.state === "reserved"
        ? "Reserved table"
        : "Open table"

  return (
    <Link
      href={`/waiter/table/${table.id}`}
      style={{
        animationDelay: `${Math.min(index, 12) * 20}ms`,
        animationFillMode: "backwards",
      }}
      className={cn(
        "group flex min-h-[126px] animate-in flex-col rounded-2xl border border-[var(--waiter-divider)] bg-card p-3.5",
        "fade-in slide-in-from-bottom-1 duration-200",
        "transition-colors hover:border-[#fc8019]/50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-[17px] font-extrabold tracking-tight text-[var(--waiter-ink)]">
          {table.label}
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold",
            meta.chip,
          )}
        >
          <span className={cn("size-1.5 rounded-full", meta.dot)} aria-hidden />
          {meta.label}
        </span>
      </div>

      <div className="mt-1.5 flex-1 space-y-0.5 text-[11px] text-[var(--waiter-muted)]">
        {seated ? (
          <>
            <div className="inline-flex items-center gap-1">
              <Users className="size-3" aria-hidden />
              {table.guests} guests
            </div>
            {table.seatedAt && (
              <div className="tabular-nums">
                Seated <AgeTimer iso={table.seatedAt} />
              </div>
            )}
          </>
        ) : (
          <div className="inline-flex items-center gap-1">
            <Users className="size-3" aria-hidden />
            Seats {table.capacity}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-dashed border-[var(--waiter-divider)] pt-2">
        <span
          className={cn(
            "truncate text-[11px] font-bold",
            table.totalMinor > 0 || (seated && table.state === "seated")
              ? "text-[#fc8019]"
              : "text-[var(--waiter-muted)]",
          )}
        >
          {footer}
          {table.totalMinor > 0 || (seated && table.state === "seated") ? " ›" : ""}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {table.readyCount > 0 && (
            <span className="rounded-md bg-[#48c479] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {table.readyCount} ready
            </span>
          )}
          {table.openRequests > 0 && (
            <span className="rounded-md border border-[#fc8019] px-1.5 py-0.5 text-[10px] font-bold text-[#fc8019]">
              {table.openRequests} call{table.openRequests === 1 ? "" : "s"}
            </span>
          )}
        </span>
      </div>
    </Link>
  )
}
