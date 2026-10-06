"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"

import type { StorefrontOrder } from "@/lib/mock-data/storefront"
import { formatMoney } from "@/lib/storefront/format"
import {
  isOrderActive,
  stageAt,
  stageLabel,
  type LiveStage,
} from "@/lib/storefront/order-status"
import { cn } from "@/lib/utils"

const MODE_LABEL: Record<StorefrontOrder["mode"], string> = {
  dine_in: "Dine In",
  pickup: "Pickup",
  delivery: "Delivery",
}

export function StagePill({
  stage,
  mode,
  className,
}: {
  stage: LiveStage
  mode: StorefrontOrder["mode"]
  className?: string
}) {
  const tone =
    stage === "completed"
      ? "bg-[#EAF7F0] text-[var(--store8-success)]"
      : stage === "cancelled"
        ? "bg-[#FDECEC] text-[var(--store8-danger)]"
        : "bg-[var(--brand-soft)] text-[var(--brand)]"
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold",
        tone,
        className
      )}
    >
      {stage !== "completed" && stage !== "cancelled" && (
        <span
          className="size-1.5 animate-pulse rounded-full bg-current"
          aria-hidden
        />
      )}
      {stageLabel(mode, stage)}
    </span>
  )
}

/** One order card for the list (spec §27 summary). */
export function OrderCard({
  order,
  now,
  onReorder,
}: {
  order: StorefrontOrder
  now: number
  onReorder?: (order: StorefrontOrder) => void
}) {
  const stage = stageAt(order, now)
  const active = isOrderActive(order, now)
  const itemCount = order.lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <div className="rounded-[16px] bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[13px] font-semibold text-[var(--foreground)]">
              {order.publicReference}
            </span>
            <span className="rounded-full bg-[var(--store8-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--store8-text-secondary)]">
              {MODE_LABEL[order.mode]}
              {order.tableLabel ? ` · ${order.tableLabel}` : ""}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[var(--store8-text-muted)] tabular-nums">
            {itemCount} item{itemCount === 1 ? "" : "s"} ·{" "}
            {formatMoney(order.total)}
          </p>
        </div>
        <StagePill stage={stage} mode={order.mode} />
      </div>

      <p className="mt-2 truncate text-[12px] text-[var(--store8-text-secondary)]">
        {order.lines.map((line) => `${line.quantity}× ${line.name}`).join(", ")}
      </p>

      <div className="mt-3 flex items-center justify-end gap-4 border-t border-[var(--store8-border-soft)] pt-3">
        {!active && onReorder && (
          <button
            type="button"
            onClick={() => onReorder(order)}
            className="text-[13px] font-semibold text-[var(--brand)]"
          >
            Reorder
          </button>
        )}
        <Link
          href={`/store-8/orders/${order.id}`}
          className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-[var(--brand)]"
        >
          {active ? "Track Order" : "View"}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
